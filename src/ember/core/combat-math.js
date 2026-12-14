// Callers supply frontCover after testing the target's stance and incoming ray.
// Return only the amounts actually spent; combat owns the live entities.
export function resolveDamage(attacker, target, damageSpec) {
  const {damage, kind, frontCover, delivery, penetration = attacker.penetration ?? 0} = damageSpec;
  const {hp, shield = 0, armor = 0} = target;

  // 8:5 = 1.6× against shields only. Keep both sides in shield units until
  // subtraction so an exact break (24 vs 38.4) cannot leak a one-point hit.
  const amplified = kind === 'sonic' || kind === 'emp';
  const incoming = Math.max(0, damage);
  const demand = amplified ? incoming * 8 / 5 : incoming;
  const shieldDamage = Math.min(shield, demand);
  const remainder = demand - shieldDamage;
  const overflow = amplified ? remainder * 5 / 8 : remainder;

  const bypass = (kind === 'sonic' && delivery === 'ring') || delivery === 'arc' || delivery === 'refract';
  const exposed = frontCover && !bypass ? overflow * 0.7 : overflow;
  const afterArmor = exposed * 100 / (100 + Math.max(0, armor - penetration));
  const hpDamage = overflow > 0 ? Math.min(hp, Math.max(1, afterArmor)) : 0;
  return {hp:hp - hpDamage, shield:shield - shieldDamage, hpDamage, shieldDamage};
}
