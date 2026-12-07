-- Prisma şemasının ifade edemediği veri bütünlüğü kuralları.
-- Bu dosya elle yazılmıştır; docs/DATABASE_SCHEMA.md içinde açıklanır.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ───────── Kullanıcılar ─────────
ALTER TABLE users
  ADD CONSTRAINT users_login_identifier_chk CHECK (email IS NOT NULL OR username IS NOT NULL),
  ADD CONSTRAINT users_email_lower_chk CHECK (email IS NULL OR email = lower(email)),
  ADD CONSTRAINT users_username_lower_chk CHECK (username IS NULL OR username = lower(username)),
  ADD CONSTRAINT users_phone_e164_chk CHECK (phone_e164 IS NULL OR phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  ADD CONSTRAINT users_failed_login_chk CHECK (failed_login_count >= 0);

-- ───────── Öğretmen profili ─────────
ALTER TABLE teacher_profiles
  ADD CONSTRAINT teacher_slug_format_chk CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ADD CONSTRAINT teacher_experience_chk CHECK (experience_years BETWEEN 0 AND 60),
  ADD CONSTRAINT teacher_rate_chk CHECK (hourly_rate_kurus IS NULL OR hourly_rate_kurus BETWEEN 0 AND 5000000),
  ADD CONSTRAINT teacher_trial_price_chk CHECK (trial_price_kurus IS NULL OR trial_price_kurus >= 0),
  ADD CONSTRAINT teacher_rating_chk CHECK (rating_avg_x100 BETWEEN 0 AND 500 AND rating_count >= 0),
  ADD CONSTRAINT teacher_mode_chk CHECK (offers_online OR offers_in_person),
  ADD CONSTRAINT teacher_durations_chk CHECK (cardinality(lesson_durations) >= 1 AND 15 <= ALL(lesson_durations) AND 240 >= ALL(lesson_durations));

-- ───────── Müsaitlik ─────────
ALTER TABLE availability_rules
  ADD CONSTRAINT availability_weekday_chk CHECK (weekday BETWEEN 1 AND 7),
  ADD CONSTRAINT availability_minutes_chk CHECK (start_minute >= 0 AND end_minute <= 1440 AND start_minute < end_minute),
  ADD CONSTRAINT availability_valid_range_chk CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_from <= valid_to);
ALTER TABLE availability_exceptions
  ADD CONSTRAINT availability_exception_range_chk CHECK (ends_at > starts_at);

-- ───────── Rezervasyon: çift rezervasyonu veritabanı seviyesinde engelle ─────────
ALTER TABLE bookings
  ADD CONSTRAINT bookings_time_range_chk CHECK (ends_at > starts_at AND ends_at - starts_at <= interval '4 hours'),
  ADD CONSTRAINT bookings_price_chk CHECK (price_kurus >= 0),
  ADD CONSTRAINT bookings_currency_chk CHECK (currency = 'TRY');

ALTER TABLE bookings
  ADD CONSTRAINT bookings_teacher_no_overlap EXCLUDE USING gist (
    teacher_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  ) WHERE (status IN ('pending_payment', 'confirmed', 'rescheduled'));

ALTER TABLE bookings
  ADD CONSTRAINT bookings_student_no_overlap EXCLUDE USING gist (
    student_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  ) WHERE (status IN ('pending_payment', 'confirmed', 'rescheduled'));

-- ───────── Ödeme ─────────
ALTER TABLE payment_transactions
  ADD CONSTRAINT payment_amount_chk CHECK (amount_kurus > 0),
  ADD CONSTRAINT payment_breakdown_chk CHECK (
    (commission_kurus IS NULL OR commission_kurus >= 0)
    AND (provider_fee_kurus IS NULL OR provider_fee_kurus >= 0)
    AND (teacher_net_kurus IS NULL OR teacher_net_kurus >= 0)
    AND (commission_rate_bps IS NULL OR commission_rate_bps BETWEEN 0 AND 10000)
  );
ALTER TABLE refunds ADD CONSTRAINT refund_amount_chk CHECK (amount_kurus > 0);
ALTER TABLE payouts
  ADD CONSTRAINT payout_amount_chk CHECK (amount_kurus > 0),
  ADD CONSTRAINT payout_period_chk CHECK (period_end > period_start);
ALTER TABLE commission_rules
  ADD CONSTRAINT commission_rule_rate_chk CHECK (rate_bps BETWEEN 0 AND 10000),
  ADD CONSTRAINT commission_rule_range_chk CHECK (min_lesson >= 1 AND (max_lesson IS NULL OR max_lesson >= min_lesson)),
  ADD CONSTRAINT commission_rule_validity_chk CHECK (valid_to IS NULL OR valid_to > valid_from);
ALTER TABLE commissions
  ADD CONSTRAINT commission_values_chk CHECK (rate_bps BETWEEN 0 AND 10000 AND commission_kurus >= 0 AND gross_kurus >= 0 AND lesson_number >= 1);

-- ───────── Değerlendirme ve gelişim ─────────
ALTER TABLE reviews ADD CONSTRAINT review_rating_chk CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE progress_metrics ADD CONSTRAINT progress_metric_value_chk CHECK (value BETWEEN 0 AND 100);
ALTER TABLE learning_progress ADD CONSTRAINT learning_mastery_chk CHECK (mastery BETWEEN 0 AND 100);
ALTER TABLE assessment_results ADD CONSTRAINT assessment_counts_chk CHECK (correct >= 0 AND wrong >= 0 AND blank >= 0);
ALTER TABLE onboarding_progress ADD CONSTRAINT onboarding_step_chk CHECK (step_index >= 0);

-- ───────── Değiştirilemez (append-only) tablolar ─────────
CREATE OR REPLACE FUNCTION odak_forbid_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% tablosu yalnızca eklemeye açıktır (append-only); % işlemi engellendi.', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER audit_logs_append_only BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION odak_forbid_mutation();
CREATE TRIGGER booking_status_history_append_only BEFORE UPDATE OR DELETE ON booking_status_history
  FOR EACH ROW EXECUTE FUNCTION odak_forbid_mutation();
CREATE TRIGGER commissions_append_only BEFORE UPDATE OR DELETE ON commissions
  FOR EACH ROW EXECUTE FUNCTION odak_forbid_mutation();
CREATE TRIGGER user_consents_append_only BEFORE UPDATE OR DELETE ON user_consents
  FOR EACH ROW EXECUTE FUNCTION odak_forbid_mutation();
CREATE TRIGGER whatsapp_consents_append_only BEFORE UPDATE OR DELETE ON whatsapp_consents
  FOR EACH ROW EXECUTE FUNCTION odak_forbid_mutation();

-- Kazanç defteri: tutar/taraf/tür değişemez, satır silinemez; yalnızca durum ilerleyebilir.
CREATE OR REPLACE FUNCTION odak_teacher_earnings_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'teacher_earnings satırları silinemez; ters kayıt kullanın.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.amount_kurus <> OLD.amount_kurus OR NEW.teacher_id <> OLD.teacher_id OR NEW.type <> OLD.type
     OR NEW.payment_transaction_id IS DISTINCT FROM OLD.payment_transaction_id
     OR NEW.booking_id IS DISTINCT FROM OLD.booking_id THEN
    RAISE EXCEPTION 'teacher_earnings kaydının tutarı veya tarafları değiştirilemez.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER teacher_earnings_guard BEFORE UPDATE OR DELETE ON teacher_earnings
  FOR EACH ROW EXECUTE FUNCTION odak_teacher_earnings_guard();

-- Ödeme işlemi: komisyon kırılımı bir kez yazıldıktan sonra değiştirilemez.
CREATE OR REPLACE FUNCTION odak_payment_snapshot_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.commission_rate_bps IS NOT NULL AND (
       NEW.commission_rate_bps IS DISTINCT FROM OLD.commission_rate_bps
    OR NEW.commission_kurus IS DISTINCT FROM OLD.commission_kurus
    OR NEW.teacher_net_kurus IS DISTINCT FROM OLD.teacher_net_kurus
    OR NEW.amount_kurus <> OLD.amount_kurus) THEN
    RAISE EXCEPTION 'Ödeme işleminin tutar ve komisyon kırılımı sabittir.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER payment_snapshot_guard BEFORE UPDATE ON payment_transactions
  FOR EACH ROW EXECUTE FUNCTION odak_payment_snapshot_guard();

-- İşlenmemiş iş kuyruğunu hızlı almak için kısmi indeks.
CREATE INDEX notification_jobs_due_idx ON notification_jobs (run_at) WHERE status IN ('pending', 'failed');
