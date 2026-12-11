CREATE TABLE IF NOT EXISTS "saib_ml_interaction" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "deployment" varchar(32) NOT NULL,
  "host" varchar(255) NOT NULL,
  "actor_id" text NOT NULL,
  "message" text NOT NULL,
  "reply" text NOT NULL,
  "source" varchar(64) NOT NULL,
  "region" varchar(64),
  "language" varchar(16),
  "context" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "saib_ml_interaction_deployment_created_idx"
  ON "saib_ml_interaction" ("deployment", "created_at");

CREATE INDEX IF NOT EXISTS "saib_ml_interaction_actor_created_idx"
  ON "saib_ml_interaction" ("actor_id", "created_at");
