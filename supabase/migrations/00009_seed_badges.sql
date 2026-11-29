-- 00009_seed_badges.sql
-- Seeds all achievement badges (core milestones + per-section completion) idempotently.

insert into public.badges (id, name, description) values
  ('first-read', 'READ ONE', 'Finished one formula page. Reading is not mastery. Run the code or pass the check next.'),
  ('first-run', 'CODE RAN', 'Executed your first NumPy block in the browser. Next step: pass the 3-question check.'),
  ('first-mastery', 'FIRST BLOOD', 'Passed your first server-graded check. One formula proven. Open the next unlocked formula.'),
  ('ten-mastered', 'TEN PROVEN', 'Mastered 10 formulas with verified checks. Keep clearing overdue reviews so none decay.'),
  ('seven-day-streak', 'SEVEN IN A ROW', 'Studied on 7 consecutive local days. Read, run code, or pass a check tomorrow to hold it.'),
  ('thirty-day-streak', 'NO DAYS OFF', 'Held an unbroken 30-day study streak. Keep passing checks and clearing daily reviews.'),
  ('section-complete-tensors-and-norms', '01 PROVEN', 'Mastered every authored formula in Tensors & Norms. Move to the next unlocked section.'),
  ('section-complete-probability-and-entropy', '02 PROVEN', 'Mastered every authored formula in Probability & Entropy. Move to the next unlocked section.'),
  ('section-complete-information-divergence', '03 PROVEN', 'Mastered every authored formula in Information Divergence. Move to the next unlocked section.'),
  ('section-complete-activations-and-gating', '04 PROVEN', 'Mastered every authored formula in Activations & Gating. Move to the next unlocked section.'),
  ('section-complete-normalization', '05 PROVEN', 'Mastered every authored formula in Normalization Layers. Move to the next unlocked section.'),
  ('section-complete-attention-mechanisms', '06 PROVEN', 'Mastered every authored formula in Attention Mechanisms. Move to the next unlocked section.'),
  ('section-complete-positional-encodings', '07 PROVEN', 'Mastered every authored formula in Positional Encodings. Move to the next unlocked section.'),
  ('section-complete-transformer-blocks', '08 PROVEN', 'Mastered every authored formula in Transformer Blocks. Move to the next unlocked section.'),
  ('section-complete-decoding-and-sampling', '09 PROVEN', 'Mastered every authored formula in Decoding & Sampling. Move to the next unlocked section.'),
  ('section-complete-optimization-and-schedules', '10 PROVEN', 'Mastered every authored formula in Optimization & Schedules. Move to the next unlocked section.'),
  ('section-complete-regularization-and-init', '11 PROVEN', 'Mastered every authored formula in Regularization & Init. Move to the next unlocked section.'),
  ('section-complete-backpropagation-and-autodiff', '12 PROVEN', 'Mastered every authored formula in Backpropagation & Autodiff. Move to the next unlocked section.'),
  ('section-complete-scaling-laws-and-compute', '13 PROVEN', 'Mastered every authored formula in Scaling Laws & Compute. Move to the next unlocked section.'),
  ('section-complete-lora-and-quantization', '14 PROVEN', 'Mastered every authored formula in LoRA & Quantization. Move to the next unlocked section.'),
  ('section-complete-mdp-and-bellman', '15 PROVEN', 'Mastered every authored formula in MDPs & Bellman Equations. Move to the next unlocked section.'),
  ('section-complete-temporal-difference-and-q', '16 PROVEN', 'Mastered every authored formula in TD Learning & Q-Learning. Move to the next unlocked section.'),
  ('section-complete-policy-gradients', '17 PROVEN', 'Mastered every authored formula in Policy Gradients. Move to the next unlocked section.'),
  ('section-complete-actor-critic-and-gae', '18 PROVEN', 'Mastered every authored formula in Actor-Critic & GAE. Move to the next unlocked section.'),
  ('section-complete-trust-region-and-ppo', '19 PROVEN', 'Mastered every authored formula in Trust Region & PPO. Move to the next unlocked section.'),
  ('section-complete-rlhf-and-preference-opt', '20 PROVEN', 'Mastered every authored formula in RLHF & Preference Optimization. Move to the next unlocked section.')
on conflict (id) do update
  set name = excluded.name,
      description = excluded.description;
