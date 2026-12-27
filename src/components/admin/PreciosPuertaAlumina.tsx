"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ACCESORIOS_PUERTA, REFERENCIAS_PERFIL_PUERTA } from "@/lib/calculo/motor-puerta-alumina"
import { ACCESORIOS_PUERTA_ALUMINA, PERFILES_PUERTA_ALUMINA } from "@/lib/catalogo-alumina"
import { conPrecioOpcional, precioDesdeTexto } from "@/lib/precios"
import type { ConfiguracionPrecios } from "@/lib/types"

type PreciosPuerta = Pick<ConfiguracionPrecios, "preciosPerfilPuerta" | "preciosAccesorioPuerta">

interface PreciosPuertaAluminaProps extends PreciosPuerta {
    idPrefijo: string
    onChange: (cambios: Partial<PreciosPuerta>) => void
}

interface GrupoPreciosProps<K extends string> {
    titulo: string
    idPrefijo: string
    claves: readonly K[]
    nombres: Record<K, { nombre: string }>
    precios: Partial<Record<K, number>>
    onChange: (precios: Partial<Record<K, number>>) => void
}

function GrupoPrecios<K extends string>({ titulo, idPrefijo, claves, nombres, precios, onChange }: GrupoPreciosProps<K>) {
    return (
        <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{titulo}</legend>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {claves.map((clave) => {
                    const id = `${idPrefijo}-${clave}`
                    return (
                        <div key={clave} className="space-y-2">
                            <Label htmlFor={id}>{nombres[clave].nombre}</Label>
                            <Input
                                id={id}
                                type="number"
                                min="0"
                                inputMode="numeric"
                                placeholder="Sin precio"
                                value={precios[clave] ?? ""}
                                onChange={(e) => onChange(conPrecioOpcional(precios, clave, precioDesdeTexto(e.target.value)))}
                            />
                        </div>
                    )
                })}
            </div>
        </fieldset>
    )
}

// Los mismos campos en Admin → Precios y en el cotizador. Un campo vacío se cobra a $0.
export function PreciosPuertaAlumina({ idPrefijo, preciosPerfilPuerta, preciosAccesorioPuerta, onChange }: PreciosPuertaAluminaProps) {
    return (
        <div className="space-y-6">
            <GrupoPrecios
                titulo="Perfiles de puerta (barra de 6 m)"
                idPrefijo={idPrefijo}
                claves={REFERENCIAS_PERFIL_PUERTA}
                nombres={PERFILES_PUERTA_ALUMINA}
                precios={preciosPerfilPuerta}
                onChange={(precios) => onChange({ preciosPerfilPuerta: precios })}
            />
            <GrupoPrecios
                titulo="Accesorios de puerta (por unidad)"
                idPrefijo={idPrefijo}
                claves={ACCESORIOS_PUERTA}
                nombres={ACCESORIOS_PUERTA_ALUMINA}
                precios={preciosAccesorioPuerta}
                onChange={(precios) => onChange({ preciosAccesorioPuerta: precios })}
            />
            <p className="text-xs text-muted-foreground">
                Vacío = se cobra a $0. El recargo por color de aluminio, el vidrio y el sandblasting son los mismos de las ventanas.
            </p>
        </div>
    )
}
