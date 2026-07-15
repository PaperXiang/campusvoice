CREATE TABLE "feedback_replies" (
    "id" UUID NOT NULL,
    "feedback_id" UUID NOT NULL,
    "content" VARCHAR(1000) NOT NULL,
    "actor_type" "HistoryActorType" NOT NULL DEFAULT 'HANDLER',
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "feedback_replies_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "feedback_replies_feedback_id_created_at_idx"
ON "feedback_replies"("feedback_id", "created_at");

ALTER TABLE "feedback_replies"
ADD CONSTRAINT "feedback_replies_feedback_id_fkey"
FOREIGN KEY ("feedback_id") REFERENCES "feedbacks"("id")
ON DELETE CASCADE ON UPDATE CASCADE;