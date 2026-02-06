-- ============================================
-- Skinote V22 - Supabase Database Schema
-- ============================================

-- 사용자 테이블
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL, -- 실제로는 bcrypt 해시 사용
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    referral_code TEXT UNIQUE,
    referred_by TEXT, -- 추천인 username
    level INTEGER DEFAULT 1,
    experience INTEGER DEFAULT 0,
    last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    streak INTEGER DEFAULT 0,
    last_record_date DATE,
    share_count INTEGER DEFAULT 0 -- 공유 횟수
);

-- 시술 기록 테이블
CREATE TABLE records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    record_date DATE NOT NULL,
    procedure_name TEXT NOT NULL,
    procedure_detail TEXT,
    body_part TEXT,
    hospital TEXT,
    cost INTEGER, -- 만원 단위
    pain_vas INTEGER, -- 0-10
    symptoms TEXT, -- 콤마로 구분된 증상
    memo TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 커뮤니티 게시글 테이블
CREATE TABLE community_posts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    nickname TEXT NOT NULL, -- 익명 닉네임
    category TEXT NOT NULL, -- 'share', 'talk', 'tip', 'review'
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 추천 추적 테이블
CREATE TABLE referrals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    referrer_username TEXT NOT NULL, -- 추천한 사람
    referred_username TEXT NOT NULL, -- 가입한 사람
    referral_code TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(referrer_username, referred_username)
);

-- 분석 로그 테이블
CREATE TABLE analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    action TEXT NOT NULL, -- 'login', 'add_record', 'view_stats', etc.
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 병원 템플릿 테이블
CREATE TABLE hospital_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    hospital_name TEXT NOT NULL,
    is_favorite BOOLEAN DEFAULT false,
    usage_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(user_id, hospital_name)
);

-- ============================================
-- 인덱스 생성 (성능 최적화)
-- ============================================

CREATE INDEX idx_records_user_id ON records(user_id);
CREATE INDEX idx_records_date ON records(record_date);
CREATE INDEX idx_community_category ON community_posts(category);
CREATE INDEX idx_community_created ON community_posts(created_at DESC);
CREATE INDEX idx_referrals_referrer ON referrals(referrer_username);
CREATE INDEX idx_analytics_user_action ON analytics(user_id, action);

-- ============================================
-- RLS (Row Level Security) 정책
-- ============================================

-- Users: 자신의 정보만 읽기/수정 가능
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own data" ON users
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own data" ON users
    FOR UPDATE USING (auth.uid() = id);

-- Records: 자신의 기록만 CRUD 가능
ALTER TABLE records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own records" ON records
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert own records" ON records
    FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own records" ON records
    FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete own records" ON records
    FOR DELETE USING (user_id = auth.uid());

-- Community: 모두 읽기 가능, 자신의 글만 수정/삭제
ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view posts" ON community_posts
    FOR SELECT USING (true);

CREATE POLICY "Users can insert own posts" ON community_posts
    FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own posts" ON community_posts
    FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete own posts" ON community_posts
    FOR DELETE USING (user_id = auth.uid());

-- ============================================
-- 함수: 레벨업 체크
-- ============================================

CREATE OR REPLACE FUNCTION check_level_up(user_uuid UUID)
RETURNS VOID AS $$
DECLARE
    current_exp INTEGER;
    current_level INTEGER;
    new_level INTEGER;
BEGIN
    SELECT experience, level INTO current_exp, current_level
    FROM users WHERE id = user_uuid;
    
    new_level := FLOOR(current_exp / 100) + 1; -- 100exp당 1레벨
    
    IF new_level > current_level THEN
        UPDATE users SET level = new_level WHERE id = user_uuid;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 트리거: 기록 추가 시 경험치 증가
-- ============================================

CREATE OR REPLACE FUNCTION add_experience_on_record()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE users 
    SET 
        experience = experience + 10,
        last_record_date = NEW.record_date
    WHERE id = NEW.user_id;
    
    -- 레벨업 체크
    PERFORM check_level_up(NEW.user_id);
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_add_experience
AFTER INSERT ON records
FOR EACH ROW
EXECUTE FUNCTION add_experience_on_record();

-- ============================================
-- 함수: 스트릭 계산
-- ============================================

CREATE OR REPLACE FUNCTION calculate_streak(user_uuid UUID)
RETURNS INTEGER AS $$
DECLARE
    last_date DATE;
    today DATE := CURRENT_DATE;
    streak_count INTEGER := 0;
BEGIN
    SELECT last_record_date INTO last_date
    FROM users WHERE id = user_uuid;
    
    IF last_date IS NULL THEN
        RETURN 0;
    END IF;
    
    -- 연속 기록 계산 로직
    IF last_date = today THEN
        -- 오늘 기록했으면 현재 스트릭 유지
        SELECT streak INTO streak_count FROM users WHERE id = user_uuid;
    ELSIF last_date = today - INTERVAL '1 day' THEN
        -- 어제 기록했으면 +1
        UPDATE users SET streak = streak + 1 WHERE id = user_uuid;
        SELECT streak INTO streak_count FROM users WHERE id = user_uuid;
    ELSE
        -- 끊김
        UPDATE users SET streak = 1 WHERE id = user_uuid;
        streak_count := 1;
    END IF;
    
    RETURN streak_count;
END;
$$ LANGUAGE plpgsql;
