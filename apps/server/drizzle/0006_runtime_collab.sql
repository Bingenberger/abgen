ALTER TABLE "sessions" ADD COLUMN "version" text;
--> statement-breakpoint
CREATE TABLE "collab_state" (
 "document_id" uuid PRIMARY KEY NOT NULL REFERENCES "documents"("id") ON DELETE CASCADE,
 "snapshot" bytea NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
