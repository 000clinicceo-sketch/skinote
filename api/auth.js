/**
 * Skinote API - 인증 (로그인/회원가입)
 * Vercel Serverless Function
 */

import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// 추천 코드 생성
function generateReferralCode(username) {
  return username.toLowerCase() + Math.random().toString(36).substr(2, 6);
}

export default async function handler(req, res) {
  // CORS 헤더
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { username, password, referralCode, action } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '아이디와 비밀번호를 입력하세요' });
    }

    // ============================================
    // 로그인
    // ============================================
    if (action === 'login') {
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('username', username)
        .single();

      if (error || !user) {
        return res.status(401).json({ error: '아이디 또는 비밀번호가 틀렸습니다' });
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        return res.status(401).json({ error: '아이디 또는 비밀번호가 틀렸습니다' });
      }

      // 마지막 접속 시간 업데이트
      await supabase
        .from('users')
        .update({ last_seen: new Date().toISOString() })
        .eq('id', user.id);

      // 분석 로그
      await supabase.from('analytics').insert({
        user_id: user.id,
        action: 'login',
        details: {}
      });

      return res.status(200).json({
        success: true,
        user: {
          id: user.id,
          username: user.username,
          level: user.level,
          experience: user.experience,
          streak: user.streak,
          referralCode: user.referral_code,
          shareCount: user.share_count || 0
        }
      });
    }

    // ============================================
    // 회원가입
    // ============================================
    if (action === 'signup') {
      // 중복 체크
      const { data: existingUser } = await supabase
        .from('users')
        .select('username')
        .eq('username', username)
        .single();

      if (existingUser) {
        return res.status(409).json({ error: '이미 사용 중인 아이디입니다' });
      }

      // 비밀번호 해싱
      const hashedPassword = await bcrypt.hash(password, 10);
      const myReferralCode = generateReferralCode(username);

      // 사용자 생성
      const { data: newUser, error: insertError } = await supabase
        .from('users')
        .insert({
          username,
          password: hashedPassword,
          referral_code: myReferralCode,
          referred_by: referralCode || null,
          level: 1,
          experience: 0,
          streak: 0
        })
        .select()
        .single();

      if (insertError) {
        throw insertError;
      }

      // 추천인 처리
      if (referralCode) {
        const { data: referrer } = await supabase
          .from('users')
          .select('username, id')
          .eq('referral_code', referralCode)
          .single();

        if (referrer) {
          // 추천 기록 저장
          await supabase.from('referrals').insert({
            referrer_username: referrer.username,
            referred_username: username,
            referral_code: referralCode
          });

          // 추천인 경험치 +50
          await supabase.rpc('add_referral_bonus', { 
            referrer_id: referrer.id 
          });
        }
      }

      // 분석 로그
      await supabase.from('analytics').insert({
        user_id: newUser.id,
        action: 'signup',
        details: { referralCode: referralCode || null }
      });

      return res.status(201).json({
        success: true,
        user: {
          id: newUser.id,
          username: newUser.username,
          level: newUser.level,
          experience: newUser.experience,
          streak: newUser.streak,
          referralCode: newUser.referral_code,
          shareCount: 0
        }
      });
    }

    return res.status(400).json({ error: 'Invalid action' });

  } catch (error) {
    console.error('Auth error:', error);
    return res.status(500).json({ error: '서버 오류가 발생했습니다' });
  }
}
