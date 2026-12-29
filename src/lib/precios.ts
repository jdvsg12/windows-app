import { ACCESORIOS_PUERTA, REFERENCIAS_PERFIL_PUERTA } from "./calculo/motor-puerta-alumina"
import { ACCESORIOS_PUERTA_ALUMINA, PERFILES_PUERTA_ALUMINA } from "./catalogo-alumina"
import type { ConfiguracionPrecios, ParametrosPuertaAlumina } from "./types"

// Helpers for the "price per type" maps in ConfiguracionPrecios (glass by color/thickness,
// lock and roller by type): an absent key means "use the general price".

export function conPrecioOpcional<K extends string>(
    precios: Partial<Record<K, number>>,
    clave: K,
    valor: number | undefined
): Partial<Record<K, number>> {
    const nuevos = { ...precios }
    if (valor === undefined) delete nuevos[clave]
    else nuevos[clave] = valor
    return nuevos
}

// Fuera de rango no se guarda nada: ajustar 125 a 100 regalaría los materiales por un error de tecleo.
export const esPorcentajeValido = (valor: number): boolean => valor >= 0 && valor <= 100

// What a price input holds: empty, zero, negative or not a number all mean "no own price".
export function precioDesdeTexto(texto: string): number | undefined {
    const valor = Number(texto)
    return texto.trim() === "" || !Number.isFinite(valor) || valor <= 0 ? undefined : valor
}

// Lo que lleva toda puerta y se está cobrando a $0 porque nadie ha cargado su precio.
export function preciosPuertaSinCargar(
    precios: Pick<ConfiguracionPrecios, "preciosPerfilPuerta" | "preciosAccesorioPuerta">,
    { tornillosInstalacion }: Pick<ParametrosPuertaAlumina, "tornillosInstalacion">
): string[] {
    // Admin permite 0 tornillos de instalación: entonces no hace falta su precio.
    const accesorios = ACCESORIOS_PUERTA.filter((clave) => clave !== "tornilloInstalacion" || tornillosInstalacion > 0)
    return [
        ...REFERENCIAS_PERFIL_PUERTA.filter((clave) => !precios.preciosPerfilPuerta[clave]).map(
            (clave) => PERFILES_PUERTA_ALUMINA[clave].nombre
        ),
        ...accesorios.filter((clave) => !precios.preciosAccesorioPuerta[clave]).map(
            (clave) => ACCESORIOS_PUERTA_ALUMINA[clave].nombre
        ),
    ]
}
