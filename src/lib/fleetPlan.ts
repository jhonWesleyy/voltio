/**
 * Valores típicos da categoria, arredondados e sem marca. Servem para mostrar
 * a ordem de grandeza, não para dimensionar um projeto real.
 */
export const FLEET = {
  van: {
    name: 'Van de entrega', short: 'Van', battery: 80, kwhPerKm: 0.3, kmDay: 150, depotKw: 60, kmPerLiter: 9,
    where: 'no assoalho', extra: 'Recarga na base durante a noite',
  },
  bus: {
    name: 'Ônibus urbano de 12 m', short: 'Ônibus', battery: 350, kwhPerKm: 1.2, kmDay: 220, depotKw: 150, kmPerLiter: 2.3,
    where: 'no teto', extra: 'Pantógrafo no terminal para completar em minutos',
  },
  truck: {
    name: 'Caminhão pesado', short: 'Caminhão', battery: 540, kwhPerKm: 1.3, kmDay: 300, depotKw: 350, kmPerLiter: 2.5,
    where: 'nas laterais do chassi', extra: 'Na estrada, padrão MCS de até 3,75\u00a0MW',
  },
} as const
export type FleetKind = keyof typeof FLEET

export const CHARGE_EFF = 0.92 // perdas da conversão AC/DC até a bateria
export const DAYS_PER_YEAR = 300 // dias de operação
export const CO2_PER_LITER = 2.6 // kg de CO₂ por litro de diesel

/** Energia tirada da rede para repor `km` rodados por um veículo, em kWh. */
export const energyPerVehicle = (kind: FleetKind, km: number) => (km * FLEET[kind].kwhPerKm) / CHARGE_EFF

type PlanInput = {
  kind: FleetKind
  /** veículos na garagem */
  count: number
  /** km que cada um roda por dia */
  km: number
  /** horas paradas para recarga */
  hours: number
}

/** Dimensionamento rápido da garagem: energia por noite, carregadores e pico de demanda. */
export function planFleet({ kind, count, km, hours }: PlanInput) {
  const v = FLEET[kind]
  const total = energyPerVehicle(kind, km) * count
  // sem gestão: um carregador por vaga e todos começam juntos quando a frota chega
  const peakRaw = count * v.depotKw
  const dieselYear = (count * km * DAYS_PER_YEAR) / v.kmPerLiter
  return {
    /** kWh por noite */
    total,
    chargers: Math.min(count, Math.max(1, Math.ceil(total / (v.depotKw * hours)))),
    /** kW */
    peakRaw,
    /** kW, com a recarga distribuída pela janela disponível */
    peakManaged: Math.min(peakRaw, total / hours),
    /** litros */
    dieselYear,
    /** toneladas */
    co2Year: (dieselYear * CO2_PER_LITER) / 1000,
  }
}
