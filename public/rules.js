export function score(multiplier, number) {
  if (multiplier === 'miss' && number === 0) return {points:0,label:'MISS'};
  if (multiplier === 'bull' && (number === 25 || number === 50)) return {points:number,label:String(number)};
  const modes = new Map([['single', [1,'S']], ['double', [2,'D']], ['triple', [3,'T']]]);
  const mode = modes.get(multiplier);
  if (!mode || !Number.isInteger(number) || number < 1 || number > 20) return null;
  const [factor, prefix] = mode;
  return {points:factor * number,label:prefix + number};
}
