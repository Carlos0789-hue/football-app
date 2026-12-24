-- Special cards now multiply the coins from their points (x2 or x3). A team can earn
-- up to 1,500 coins a gameweek as before, plus up to 1,500 from special cards.
-- Needs step 12 (team mode). Safe to run more than once.

alter table public.squad_scores drop constraint if exists squad_scores_coins_check;
alter table public.squad_scores add constraint squad_scores_coins_check check (coins between 0 and 3000);
