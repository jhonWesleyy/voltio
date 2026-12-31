/** Premissas do cálculo. Ficam visíveis na página para a conta ser verificável. */
export const KM_PER_LITER = 11 // carro compacto a gasolina, uso misto
export const KWH_PER_100KM = 16 // elétrico compacto, já com perdas da recarga

type EconomyInput = {
  /** km rodados por mês */
  km: number
  /** R$ por litro de gasolina */
  fuel: number
  /** R$ por kWh */
  tariff: number
  /** preço do carregador, em R$ */
  chargerPrice: number
}

/** Custo mensal com gasolina e com energia, e em quantos meses o carregador se paga. */
export function calcEconomy({ km, fuel, tariff, chargerPrice }: EconomyInput) {
  const gasMonth = (km / KM_PER_LITER) * fuel
  const evMonth = ((km * KWH_PER_100KM) / 100) * tariff
  const saving = gasMonth - evMonth
  return {
    gasMonth,
    evMonth,
    /** nunca negativa: sem economia, vale zero */
    savingYear: Math.max(0, saving * 12),
    /** meses inteiros, arredondados para cima; Infinity quando não se paga */
    paybackMonths: saving > 0 ? Math.max(1, Math.ceil(chargerPrice / saving)) : Infinity,
  }
}
