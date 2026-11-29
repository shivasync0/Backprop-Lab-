-- 00009_seed_badges.sql
-- Seeds all achievement badges (core milestones + per-section completion) idempotently.

insert into public.badges (id, name, description) values
  ('first-read', 'INK STAINED', 'Read your first formula cleanly.'),
  ('first-run', 'COLD BOOT', 'Ran your first in-browser NumPy snippet.'),
  ('first-mastery', 'FIRST BLOOD', 'Passed your first server-graded mastery check.'),
  ('ten-mastered', 'DOUBLE DIGITS', 'Mastered 10 formulas with verified checks.'),
  ('seven-day-streak', 'SEVEN STRAIGHT', 'Held an active study streak for 7 days.'),
  ('thirty-day-streak', 'NO DAYS OFF', 'Held an unbroken study streak for 30 days.'),
  ('section-complete-tensors-and-norms', '01 CLEARED', 'Mastered every formula in Tensors & Norms.'),
  ('section-complete-probability-and-entropy', '02 CLEARED', 'Mastered every formula in Probability & Entropy.'),
  ('section-complete-information-divergence', '03 CLEARED', 'Mastered every formula in Information Divergence.'),
  ('section-complete-activations-and-gating', '04 CLEARED', 'Mastered every formula in Activations & Gating.'),
  ('section-complete-normalization', '05 CLEARED', 'Mastered every formula in Normalization Layers.'),
  ('section-complete-attention-mechanisms', '06 CLEARED', 'Mastered every formula in Attention Mechanisms.'),
  ('section-complete-positional-encodings', '07 CLEARED', 'Mastered every formula in Positional Encodings.'),
  ('section-complete-transformer-blocks', '08 CLEARED', 'Mastered every formula in Transformer Blocks.'),
  ('section-complete-decoding-and-sampling', '09 CLEARED', 'Mastered every formula in Decoding & Sampling.'),
  ('section-complete-optimization-and-schedules', '10 CLEARED', 'Mastered every formula in Optimization & Schedules.'),
  ('section-complete-regularization-and-init', '11 CLEARED', 'Mastered every formula in Regularization & Init.'),
  ('section-complete-backpropagation-and-autodiff', '12 CLEARED', 'Mastered every formula in Backpropagation & Autodiff.'),
  ('section-complete-scaling-laws-and-compute', '13 CLEARED', 'Mastered every formula in Scaling Laws & Compute.'),
  ('section-complete-lora-and-quantization', '14 CLEARED', 'Mastered every formula in LoRA & Quantization.'),
  ('section-complete-mdp-and-bellman', '15 CLEARED', 'Mastered every formula in MDPs & Bellman Equations.'),
  ('section-complete-temporal-difference-and-q', '16 CLEARED', 'Mastered every formula in TD Learning & Q-Learning.'),
  ('section-complete-policy-gradients', '17 CLEARED', 'Mastered every formula in Policy Gradients.'),
  ('section-complete-actor-critic-and-gae', '18 CLEARED', 'Mastered every formula in Actor-Critic & GAE.'),
  ('section-complete-trust-region-and-ppo', '19 CLEARED', 'Mastered every formula in Trust Region & PPO.'),
  ('section-complete-rlhf-and-preference-opt', '20 CLEARED', 'Mastered every formula in RLHF & Preference Optimization.')
on conflict (id) do update
  set name = excluded.name,
      description = excluded.description;
