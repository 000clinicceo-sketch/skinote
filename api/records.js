/**
 * Skinote API - 시술 기록 관리
 * Vercel Serverless Function
 */

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const userId = req.headers['x-user-id'];
    if (!userId) {
      return res.status(401).json({ error: '인증이 필요합니다' });
    }

    // ============================================
    // GET: 기록 조회
    // ============================================
    if (req.method === 'GET') {
      const { year } = req.query;

      let query = supabase
        .from('records')
        .select('*')
        .eq('user_id', userId)
        .order('record_date', { ascending: false });

      if (year) {
        query = query
          .gte('record_date', `${year}-01-01`)
          .lte('record_date', `${year}-12-31`);
      }

      const { data, error } = await query;

      if (error) throw error;

      return res.status(200).json({ success: true, records: data });
    }

    // ============================================
    // POST: 기록 추가 (배치)
    // ============================================
    if (req.method === 'POST') {
      const { records } = req.body;

      if (!records || !Array.isArray(records) || records.length === 0) {
        return res.status(400).json({ error: '기록 데이터가 필요합니다' });
      }

      // 모든 기록에 user_id 추가
      const recordsWithUserId = records.map(record => ({
        user_id: userId,
        record_date: record.date,
        procedure_name: record.procedure,
        procedure_detail: record.detail || '',
        body_part: record.bodyPart || '',
        hospital: record.hospital || '',
        cost: parseInt(record.cost) || 0,
        pain_vas: parseInt(record.painVas) || 0,
        symptoms: record.symptoms || '',
        memo: record.memo || ''
      }));

      const { data, error } = await supabase
        .from('records')
        .insert(recordsWithUserId)
        .select();

      if (error) throw error;

      // 스트릭 계산
      await supabase.rpc('calculate_streak', { user_uuid: userId });

      // 분석 로그
      await supabase.from('analytics').insert({
        user_id: userId,
        action: 'add_records',
        details: { count: records.length }
      });

      return res.status(201).json({ 
        success: true, 
        message: `${records.length}개 기록 저장 완료`,
        records: data
      });
    }

    // ============================================
    // DELETE: 기록 삭제
    // ============================================
    if (req.method === 'DELETE') {
      const { recordId } = req.query;

      if (!recordId) {
        return res.status(400).json({ error: '기록 ID가 필요합니다' });
      }

      const { error } = await supabase
        .from('records')
        .delete()
        .eq('id', recordId)
        .eq('user_id', userId); // 보안: 자신의 기록만 삭제

      if (error) throw error;

      // 분석 로그
      await supabase.from('analytics').insert({
        user_id: userId,
        action: 'delete_record',
        details: { recordId }
      });

      return res.status(200).json({ success: true, message: '기록 삭제 완료' });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (error) {
    console.error('Records error:', error);
    return res.status(500).json({ error: '서버 오류가 발생했습니다' });
  }
}
