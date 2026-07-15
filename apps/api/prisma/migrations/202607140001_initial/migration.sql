-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "FeedbackCategory" AS ENUM ('CANTEEN', 'DORMITORY', 'TEACHING', 'FACILITY', 'NETWORK', 'SAFETY', 'COMMUNITY', 'OTHER');

-- CreateEnum
CREATE TYPE "FeedbackStatus" AS ENUM ('PENDING_REVIEW', 'ACCEPTED', 'PROCESSING', 'RESOLVED', 'REJECTED', 'CLOSED');

-- CreateEnum
CREATE TYPE "FeedbackVisibility" AS ENUM ('PRIVATE', 'PUBLIC');

-- CreateEnum
CREATE TYPE "AttachmentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'DELETED');

-- CreateEnum
CREATE TYPE "HistoryActorType" AS ENUM ('SUBMITTER', 'REVIEWER', 'HANDLER', 'SYSTEM');

-- CreateTable
CREATE TABLE "feedbacks" (
    "id" UUID NOT NULL,
    "claim_code_hash" VARCHAR(64) NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "content" TEXT NOT NULL,
    "category" "FeedbackCategory" NOT NULL,
    "location" VARCHAR(100),
    "public_consent" BOOLEAN NOT NULL DEFAULT true,
    "visibility" "FeedbackVisibility" NOT NULL DEFAULT 'PRIVATE',
    "status" "FeedbackStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "review_note" VARCHAR(500),
    "public_at" TIMESTAMPTZ(3),
    "resolved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "feedbacks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback_attachments" (
    "id" UUID NOT NULL,
    "feedback_id" UUID NOT NULL,
    "storage_provider" VARCHAR(30) NOT NULL DEFAULT 'imghub',
    "storage_key" VARCHAR(500) NOT NULL,
    "storage_url" TEXT NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "status" "AttachmentStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "feedback_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback_status_histories" (
    "id" UUID NOT NULL,
    "feedback_id" UUID NOT NULL,
    "from_status" "FeedbackStatus",
    "to_status" "FeedbackStatus" NOT NULL,
    "actor_type" "HistoryActorType" NOT NULL DEFAULT 'SYSTEM',
    "note" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedback_status_histories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "target_type" VARCHAR(50) NOT NULL,
    "target_id" VARCHAR(100),
    "detail" JSONB,
    "ip_address" VARCHAR(64),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "feedbacks_claim_code_hash_key" ON "feedbacks"("claim_code_hash");

-- CreateIndex
CREATE INDEX "feedbacks_visibility_status_public_at_idx" ON "feedbacks"("visibility", "status", "public_at");

-- CreateIndex
CREATE INDEX "feedbacks_category_status_idx" ON "feedbacks"("category", "status");

-- CreateIndex
CREATE INDEX "feedbacks_created_at_idx" ON "feedbacks"("created_at");

-- CreateIndex
CREATE INDEX "feedback_attachments_feedback_id_status_idx" ON "feedback_attachments"("feedback_id", "status");

-- CreateIndex
CREATE INDEX "feedback_status_histories_feedback_id_created_at_idx" ON "feedback_status_histories"("feedback_id", "created_at");

-- CreateIndex
CREATE INDEX "admin_audit_logs_created_at_idx" ON "admin_audit_logs"("created_at");

-- AddForeignKey
ALTER TABLE "feedback_attachments" ADD CONSTRAINT "feedback_attachments_feedback_id_fkey" FOREIGN KEY ("feedback_id") REFERENCES "feedbacks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_status_histories" ADD CONSTRAINT "feedback_status_histories_feedback_id_fkey" FOREIGN KEY ("feedback_id") REFERENCES "feedbacks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

