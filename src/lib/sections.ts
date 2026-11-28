export type SectionTrack = 'shared' | 'llm' | 'rl'

export interface SectionDefinition {
  id: SectionId
  number: number
  paddedNumber: string
  title: string
  track: SectionTrack
  description: string
}

export const SECTIONS = [
  {
    id: 'tensors-and-norms',
    number: 1,
    paddedNumber: '01',
    title: 'Tensors & Norms',
    track: 'shared',
    description: 'Vector norms, matrix products, and numerical stability primitives.',
  },
  {
    id: 'probability-and-entropy',
    number: 2,
    paddedNumber: '02',
    title: 'Probability & Entropy',
    track: 'shared',
    description: 'Softmax, log-sum-exp, Shannon entropy, and cross-entropy loss.',
  },
  {
    id: 'information-divergence',
    number: 3,
    paddedNumber: '03',
    title: 'Information Divergence',
    track: 'shared',
    description: 'KL divergence, Jensen-Shannon divergence, and mutual information.',
  },
  {
    id: 'activations-and-gating',
    number: 4,
    paddedNumber: '04',
    title: 'Activations & Gating',
    track: 'llm',
    description: 'GELU, SiLU, SwiGLU, and gated linear feed-forward transforms.',
  },
  {
    id: 'normalization',
    number: 5,
    paddedNumber: '05',
    title: 'Normalization Layers',
    track: 'llm',
    description: 'LayerNorm, RMSNorm, and pre-norm residual scaling.',
  },
  {
    id: 'attention-mechanisms',
    number: 6,
    paddedNumber: '06',
    title: 'Attention Mechanisms',
    track: 'llm',
    description: 'Scaled dot-product attention, multi-head projections, and GQA.',
  },
  {
    id: 'positional-encodings',
    number: 7,
    paddedNumber: '07',
    title: 'Positional Encodings',
    track: 'llm',
    description: 'Sinusoidal encodings, RoPE, and ALiBi relative bias.',
  },
  {
    id: 'transformer-blocks',
    number: 8,
    paddedNumber: '08',
    title: 'Transformer Blocks',
    track: 'llm',
    description: 'Residual streams, causal masking, and KV cache geometry.',
  },
  {
    id: 'decoding-and-sampling',
    number: 9,
    paddedNumber: '09',
    title: 'Decoding & Sampling',
    track: 'llm',
    description: 'Temperature scaling, top-k, nucleus (top-p), and perplexity.',
  },
  {
    id: 'optimization-and-schedules',
    number: 10,
    paddedNumber: '10',
    title: 'Optimization & Schedules',
    track: 'shared',
    description: 'AdamW decoupled weight decay, cosine annealing, and warmup.',
  },
  {
    id: 'regularization-and-init',
    number: 11,
    paddedNumber: '11',
    title: 'Regularization & Init',
    track: 'shared',
    description: 'Xavier/Kaiming initialization, label smoothing, and grad clipping.',
  },
  {
    id: 'backpropagation-and-autodiff',
    number: 12,
    paddedNumber: '12',
    title: 'Backpropagation & Autodiff',
    track: 'shared',
    description: 'Jacobian-vector products, attention gradients, and checkpointing.',
  },
  {
    id: 'scaling-laws-and-compute',
    number: 13,
    paddedNumber: '13',
    title: 'Scaling Laws & Compute',
    track: 'llm',
    description: 'Chinchilla compute-optimal scaling and FLOP estimation.',
  },
  {
    id: 'lora-and-quantization',
    number: 14,
    paddedNumber: '14',
    title: 'LoRA & Quantization',
    track: 'llm',
    description: 'Low-rank adaptation matrices and affine int8/int4 quantization.',
  },
  {
    id: 'mdp-and-bellman',
    number: 15,
    paddedNumber: '15',
    title: 'MDPs & Bellman Equations',
    track: 'rl',
    description: 'Discounted returns, Bellman expectation, and optimality operators.',
  },
  {
    id: 'temporal-difference-and-q',
    number: 16,
    paddedNumber: '16',
    title: 'TD Learning & Q-Learning',
    track: 'rl',
    description: 'TD(0) error, SARSA, Q-learning, and Bellman backup targets.',
  },
  {
    id: 'policy-gradients',
    number: 17,
    paddedNumber: '17',
    title: 'Policy Gradients',
    track: 'rl',
    description: 'REINFORCE score function estimator and baseline variance reduction.',
  },
  {
    id: 'actor-critic-and-gae',
    number: 18,
    paddedNumber: '18',
    title: 'Actor-Critic & GAE',
    track: 'rl',
    description: 'Advantage functions and Generalized Advantage Estimation (GAE).',
  },
  {
    id: 'trust-region-and-ppo',
    number: 19,
    paddedNumber: '19',
    title: 'Trust Region & PPO',
    track: 'rl',
    description: 'Importance sampling ratios, PPO clipped surrogate, and entropy bonus.',
  },
  {
    id: 'rlhf-and-preference-opt',
    number: 20,
    paddedNumber: '20',
    title: 'RLHF & Preference Optimization',
    track: 'rl',
    description: 'Bradley-Terry reward modeling, KL-penalized PPO, and DPO loss.',
  },
] as const

export type SectionId = (typeof SECTIONS)[number]['id']

export const SECTION_IDS = [
  'tensors-and-norms',
  'probability-and-entropy',
  'information-divergence',
  'activations-and-gating',
  'normalization',
  'attention-mechanisms',
  'positional-encodings',
  'transformer-blocks',
  'decoding-and-sampling',
  'optimization-and-schedules',
  'regularization-and-init',
  'backpropagation-and-autodiff',
  'scaling-laws-and-compute',
  'lora-and-quantization',
  'mdp-and-bellman',
  'temporal-difference-and-q',
  'policy-gradients',
  'actor-critic-and-gae',
  'trust-region-and-ppo',
  'rlhf-and-preference-opt',
] as const satisfies readonly [SectionId, ...SectionId[]]

export const SECTIONS_BY_ID: Record<SectionId, SectionDefinition> = SECTIONS.reduce(
  (acc, section) => {
    acc[section.id] = section
    return acc
  },
  {} as Record<SectionId, SectionDefinition>
)
