ALTER TABLE "players" ALTER COLUMN "positions" SET NOT NULL;

ALTER TABLE "rooms"
  ADD CONSTRAINT "rooms_max_players_check" CHECK ("max_players" BETWEEN 2 AND 10),
  ADD CONSTRAINT "rooms_status_check" CHECK ("status" IN ('waiting', 'playing', 'finished')),
  ADD CONSTRAINT "rooms_code_check" CHECK ("code" ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$');

ALTER TABLE "room_players"
  ADD CONSTRAINT "room_players_budget_check" CHECK ("budget" >= 0);

ALTER TABLE "players"
  ADD CONSTRAINT "players_starting_price_check" CHECK ("starting_price" > 0),
  ADD CONSTRAINT "players_positions_check" CHECK (cardinality("positions") > 0);

ALTER TABLE "player_ratings"
  ADD CONSTRAINT "player_ratings_rating_check" CHECK ("rating" >= 0 AND "rating" <= 10);

ALTER TABLE "room_auctions"
  ADD CONSTRAINT "room_auctions_status_check" CHECK ("status" IN ('active', 'sold', 'unsold')),
  ADD CONSTRAINT "room_auctions_current_bid_check" CHECK ("current_bid" >= 0);

CREATE UNIQUE INDEX "room_auctions_one_active_per_room"
  ON "room_auctions" ("room_id")
  WHERE "status" = 'active';

ALTER TABLE "room_bids"
  ADD CONSTRAINT "room_bids_amount_check" CHECK ("amount" > 0);

ALTER TABLE "squad_players"
  ADD CONSTRAINT "squad_players_price_paid_check" CHECK ("price_paid" > 0),
  ADD CONSTRAINT "squad_players_assigned_slot_check" CHECK (
    "assigned_slot" IS NULL OR "assigned_slot" IN (
      'gk', 'lb', 'cb1', 'cb2', 'rb', 'cm1', 'cm2', 'cm3', 'lw', 'cf', 'rw'
    )
  );

ALTER TABLE "room_results"
  ADD CONSTRAINT "room_results_scores_check" CHECK ("home_score" >= 0 AND "away_score" >= 0);

ALTER TABLE "match_history"
  ADD CONSTRAINT "match_history_scores_check" CHECK ("home_score" >= 0 AND "away_score" >= 0);

CREATE INDEX "room_results_home_user_id_idx" ON "room_results" ("home_user_id");
CREATE INDEX "room_results_away_user_id_idx" ON "room_results" ("away_user_id");

CREATE OR REPLACE FUNCTION "set_updated_at"()
RETURNS trigger AS $$
BEGIN
  NEW."updated_at" = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "profiles_set_updated_at"
  BEFORE UPDATE ON "profiles"
  FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();

CREATE TRIGGER "rooms_set_updated_at"
  BEFORE UPDATE ON "rooms"
  FOR EACH ROW EXECUTE FUNCTION "set_updated_at"();
