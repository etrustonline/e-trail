ALTER TABLE model_photos ADD COLUMN framing TEXT NOT NULL DEFAULT 'full';
--> statement-breakpoint
ALTER TABLE tryon_history ADD COLUMN framing TEXT NOT NULL DEFAULT 'full';
