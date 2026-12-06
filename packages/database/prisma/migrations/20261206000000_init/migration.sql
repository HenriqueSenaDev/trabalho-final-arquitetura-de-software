-- CreateEnum
CREATE TYPE "health_record_kind" AS ENUM ('CONSULTATION', 'EXAM');

-- CreateEnum
CREATE TYPE "reminder_kind" AS ENUM ('CONSULTATION', 'TREATMENT', 'GENERIC');

-- CreateEnum
CREATE TYPE "reminder_frequency" AS ENUM ('SINGLE', 'PERIODIC');

-- CreateEnum
CREATE TYPE "reminder_status" AS ENUM ('ACTIVE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "scheduled_notification_status" AS ENUM ('PENDING', 'SENT', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "holders" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "holders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "holder_id" UUID NOT NULL,
    "device_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_trail" (
    "id" UUID NOT NULL,
    "route" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "audit_trail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_records" (
    "id" UUID NOT NULL,
    "holder_id" UUID NOT NULL,
    "kind" "health_record_kind" NOT NULL,
    "title" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL,
    "professional" TEXT,
    "location" TEXT,
    "notes" TEXT,
    "specialty" TEXT,
    "return_at" TIMESTAMP(3),

    CONSTRAINT "health_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attachments" (
    "id" UUID NOT NULL,
    "record_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "treatments" (
    "id" UUID NOT NULL,
    "holder_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "dosage" TEXT,
    "interval_minutes" INTEGER NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "treatments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "indicators" (
    "id" UUID NOT NULL,
    "holder_id" UUID NOT NULL,
    "type" VARCHAR(60) NOT NULL,
    "value" DECIMAL(10,2) NOT NULL,
    "unit" VARCHAR(20) NOT NULL,
    "measured_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "indicators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reminders" (
    "id" UUID NOT NULL,
    "holder_id" UUID NOT NULL,
    "origin_id" UUID,
    "kind" "reminder_kind" NOT NULL,
    "title" TEXT NOT NULL,
    "frequency" "reminder_frequency" NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "interval_minutes" INTEGER,
    "ends_at" TIMESTAMP(3),
    "status" "reminder_status" NOT NULL,
    "version" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scheduled_notifications" (
    "id" UUID NOT NULL,
    "reminder_id" UUID NOT NULL,
    "holder_id" UUID NOT NULL,
    "kind" "reminder_kind" NOT NULL,
    "scheduled_for" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "scheduled_notification_status" NOT NULL,
    "destinations" TEXT[],
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "reserved_until" TIMESTAMP(3),
    "sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scheduled_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "holders_email_key" ON "holders"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_holder_id_device_id_idx" ON "sessions"("holder_id", "device_id");

-- CreateIndex
CREATE INDEX "health_records_holder_id_occurred_at_idx" ON "health_records"("holder_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "attachments_storage_key_key" ON "attachments"("storage_key");

-- CreateIndex
CREATE INDEX "treatments_holder_id_starts_at_idx" ON "treatments"("holder_id", "starts_at");

-- CreateIndex
CREATE INDEX "indicators_holder_id_type_measured_at_idx" ON "indicators"("holder_id", "type", "measured_at");

-- CreateIndex
CREATE UNIQUE INDEX "reminders_holder_id_origin_id_key" ON "reminders"("holder_id", "origin_id");

-- CreateIndex
CREATE INDEX "scheduled_notifications_status_scheduled_for_idx" ON "scheduled_notifications"("status", "scheduled_for");

-- CreateIndex
CREATE UNIQUE INDEX "scheduled_notifications_reminder_id_version_scheduled_for_key" ON "scheduled_notifications"("reminder_id", "version", "scheduled_for");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_holder_id_fkey" FOREIGN KEY ("holder_id") REFERENCES "holders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "health_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;
