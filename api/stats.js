/**
 * Skinote API - 통계 조회
 * Vercel Serverless Function
 */

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const userId = req.headers['x-user-id'];
    const { year } = req.query;

    if (!userId) {
      return res.status(401).json({ error: '인증이 필요합니다' });
    }

    const currentYear = year || new Date().getFullYear();

    // ============================================
    // 내 통계
    // ============================================

    // 기록 조회
    const { data: records, error: recordsError } = await supabase
      .from('records')
      .select('*')
      .eq('user_id', userId)
      .gte('record_date', `${currentYear}-01-01`)
      .lte('record_date', `${currentYear}-12-31`);

    if (recordsError) throw recordsError;

    // 총 비용
    const totalCost = records.reduce((sum, r) => sum + (r.cost || 0), 0);

    // 월별 지출
    const monthlySpending = Array(12).fill(0);
    records.forEach(r => {
      const month = new Date(r.record_date).getMonth();
      monthlySpending[month] += r.cost || 0;
    });

    // 시술별 집계
    const procedureStats = {};
    records.forEach(r => {
      const name = r.procedure_name;
      if (!procedureStats[name]) {
        procedureStats[name] = { count: 0, cost: 0 };
      }
      procedureStats[name].count++;
      procedureStats[name].cost += r.cost || 0;
    });

    // TOP 5 시술
    const topProcedures = Object.entries(procedureStats)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 5)
      .map(([name, stats]) => ({ name, ...stats }));

    // ============================================
    // 전체 유저 통계 (인기 순위)
    // ============================================

    // 올해 전체 시술 집계
    const { data: allRecords, error: allError } = await supabase
      .from('records')
      .select('procedure_name, cost')
      .gte('record_date', `${currentYear}-01-01`)
      .lte('record_date', `${currentYear}-12-31`);

    if (allError) throw allError;

    const globalStats = {};
    allRecords.forEach(r => {
      const name = r.procedure_name;
      if (!globalStats[name]) {
        globalStats[name] = { count: 0, cost: 0 };
      }
      globalStats[name].count++;
      globalStats[name].cost += r.cost || 0;
    });

    const globalRanking = Object.entries(globalStats)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 10)
      .map(([name, stats], index) => ({ 
        rank: index + 1, 
        name, 
        ...stats 
      }));

    // ============================================
    // 이번 달 인기 시술
    // ============================================

    const now = new Date();
    const thisMonthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const thisMonthEnd = `${nextMonthStart.getFullYear()}-${String(nextMonthStart.getMonth() + 1).padStart(2, '0')}-01`;

    const { data: monthRecords, error: monthError } = await supabase
      .from('records')
      .select('procedure_name')
      .gte('record_date', thisMonthStart)
      .lt('record_date', thisMonthEnd);

    if (monthError) throw monthError;

    const monthStats = {};
    monthRecords.forEach(r => {
      const name = r.procedure_name;
      monthStats[name] = (monthStats[name] || 0) + 1;
    });

    const monthRanking = Object.entries(monthStats)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count], index) => ({ 
        rank: index + 1, 
        name, 
        count 
      }));

    // ============================================
    // 사용자 정보
    // ============================================

    const { data: user, error: userError } = await supabase
      .from('users')
      .select('level, experience, streak, share_count, referral_code')
      .eq('id', userId)
      .single();

    if (userError) throw userError;

    // 추천한 친구 수
    const { count: referralCount } = await supabase
      .from('referrals')
      .select('*', { count: 'exact', head: true })
      .eq('referrer_username', user.referral_code);

    return res.status(200).json({
      success: true,
      stats: {
        user: {
          level: user.level,
          experience: user.experience,
          streak: user.streak,
          shareCount: user.share_count || 0,
          referralCount: referralCount || 0
        },
        myStats: {
          totalCost,
          monthlySpending,
          procedureStats,
          topProcedures,
          totalRecords: records.length
        },
        globalStats: {
          yearRanking: globalRanking,
          monthRanking: monthRanking
        }
      }
    });

  } catch (error) {
    console.error('Stats error:', error);
    return res.status(500).json({ error: '서버 오류가 발생했습니다' });
  }
}
