/**
 * Skinote API - 커뮤니티 게시판
 * Vercel Serverless Function
 */

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// 익명 닉네임 생성
function generateAnonymousNickname() {
  const adjectives = ['예쁜', '귀여운', '사랑스러운', '멋진', '빛나는', '반짝이는', '행복한', '즐거운'];
  const nouns = ['피부', '레이저', '필러', '보톡스', '리프팅', '토닝', '슈링크', '울쎄라'];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const num = Math.floor(Math.random() * 1000);
  return `${adj}${noun}${num}`;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: '인증이 필요합니다' });
  }

  try {
    // ============================================
    // GET: 게시글 목록 조회
    // ============================================
    if (req.method === 'GET') {
      const { category, limit = 50 } = req.query;

      let query = supabase
        .from('community_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(parseInt(limit));

      if (category && category !== 'all') {
        query = query.eq('category', category);
      }

      const { data, error } = await query;

      if (error) throw error;

      return res.status(200).json({
        success: true,
        posts: data
      });
    }

    // ============================================
    // POST: 게시글 작성
    // ============================================
    if (req.method === 'POST') {
      const { category, content } = req.body;

      if (!content || content.trim().length === 0) {
        return res.status(400).json({ error: '내용을 입력하세요' });
      }

      if (!['share', 'talk', 'tip', 'review'].includes(category)) {
        return res.status(400).json({ error: '올바른 카테고리를 선택하세요' });
      }

      const nickname = generateAnonymousNickname();

      const { data, error } = await supabase
        .from('community_posts')
        .insert({
          user_id: userId,
          nickname,
          category,
          content: content.trim()
        })
        .select()
        .single();

      if (error) throw error;

      // 분석 로그
      await supabase.from('analytics').insert({
        user_id: userId,
        action: 'post_created',
        details: { category }
      });

      return res.status(201).json({
        success: true,
        message: '게시글이 작성되었습니다',
        post: data
      });
    }

    // ============================================
    // DELETE: 게시글 삭제 (자신의 글만)
    // ============================================
    if (req.method === 'DELETE') {
      const { postId } = req.query;

      if (!postId) {
        return res.status(400).json({ error: '게시글 ID가 필요합니다' });
      }

      const { error } = await supabase
        .from('community_posts')
        .delete()
        .eq('id', postId)
        .eq('user_id', userId); // 보안: 자신의 글만 삭제

      if (error) throw error;

      return res.status(200).json({
        success: true,
        message: '게시글이 삭제되었습니다'
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (error) {
    console.error('Community error:', error);
    return res.status(500).json({ error: '서버 오류가 발생했습니다' });
  }
}
