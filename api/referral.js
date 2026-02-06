/**
 * Skinote API - 추천 링크 추적
 * Vercel Serverless Function
 */

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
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
    // GET: 내 추천 통계 조회
    // ============================================
    if (req.method === 'GET') {
      // 사용자 정보 (추천 코드)
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('username, referral_code, share_count')
        .eq('id', userId)
        .single();

      if (userError) throw userError;

      // 내가 추천한 친구들
      const { data: referrals, error: referralsError } = await supabase
        .from('referrals')
        .select('referred_username, created_at')
        .eq('referrer_username', user.username)
        .order('created_at', { ascending: false });

      if (referralsError) throw referralsError;

      // 분석 로그 (공유 클릭 추적)
      const { data: shareClicks, error: clicksError } = await supabase
        .from('analytics')
        .select('created_at, details')
        .eq('user_id', userId)
        .eq('action', 'share_clicked')
        .order('created_at', { ascending: false })
        .limit(50);

      if (clicksError) throw clicksError;

      return res.status(200).json({
        success: true,
        data: {
          referralCode: user.referral_code,
          shareCount: user.share_count || 0,
          referredUsers: referrals.map(r => ({
            username: r.referred_username,
            joinedAt: r.created_at
          })),
          totalReferred: referrals.length,
          recentClicks: shareClicks.length,
          conversionRate: shareClicks.length > 0 
            ? ((referrals.length / shareClicks.length) * 100).toFixed(1)
            : 0
        }
      });
    }

    // ============================================
    // POST: 공유 링크 클릭 기록
    // ============================================
    if (req.method === 'POST') {
      const { platform, referralCode } = req.body;

      // 공유 횟수 증가
      await supabase
        .from('users')
        .update({ 
          share_count: supabase.raw('share_count + 1')
        })
        .eq('id', userId);

      // 분석 로그
      await supabase.from('analytics').insert({
        user_id: userId,
        action: 'share_clicked',
        details: { 
          platform: platform || 'direct',
          referralCode: referralCode || ''
        }
      });

      return res.status(200).json({ 
        success: true, 
        message: '공유 기록 완료' 
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (error) {
    console.error('Referral error:', error);
    return res.status(500).json({ error: '서버 오류가 발생했습니다' });
  }
}
