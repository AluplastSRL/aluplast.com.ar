ALTER TABLE "news_items" DROP CONSTRAINT "news_items_fields_by_kind";--> statement-breakpoint
-- The posts of the networks had no address: it comes from their title, with letters such as the
-- bold ones of Facebook turned into normal ones. A repeated or empty one takes part of its id.
WITH "words" AS (
	SELECT "id", "site", trim(both '-' from regexp_replace(
		regexp_replace(lower(normalize("title", NFKD)), '[\u0300-\u036f]', '', 'g'), '[^a-z0-9]+', '-', 'g'
	)) AS "slug"
	FROM "news_items" WHERE "slug" IS NULL
), "short" AS (
	SELECT "id", "site", CASE WHEN length("slug") > 80
		THEN regexp_replace(left("slug", 80), '-[^-]*$', '') ELSE "slug" END AS "slug"
	FROM "words"
), "counted" AS (
	SELECT "short".*, row_number() OVER (PARTITION BY "site", "slug" ORDER BY "id") AS "turn"
	FROM "short"
)
UPDATE "news_items" SET "slug" = CASE
	WHEN "counted"."slug" = '' THEN 'publicacion-' || left("counted"."id"::text, 8)
	WHEN "counted"."turn" > 1 OR EXISTS (
		SELECT 1 FROM "news_items" "other"
		WHERE "other"."site" = "counted"."site" AND "other"."slug" = "counted"."slug"
	) THEN "counted"."slug" || '-' || left("counted"."id"::text, 8)
	ELSE "counted"."slug"
END
FROM "counted" WHERE "news_items"."id" = "counted"."id";--> statement-breakpoint
ALTER TABLE "news_items" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "news_items" ADD CONSTRAINT "news_items_fields_by_kind" CHECK (case "news_items"."kind"
                when 'article' then "news_items"."body" is not null
                    and "news_items"."social_network" is null and "news_items"."external_url" is null
                else "news_items"."body" is null
                    and "news_items"."social_network" is not null and "news_items"."external_url" is not null
            end);