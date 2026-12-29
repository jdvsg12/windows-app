"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/common/NativeSelect"
import { SectionTitle } from "@/components/common/SectionTitle"
import { formatArea } from "@/lib/format"
import { PreciosPuertaAlumina } from "@/components/admin/PreciosPuertaAlumina"
import { TAMANOS_LAMINA, type ConfiguracionPrecios, type CostosCalculadosCotizador, type DescuentoProveedorObra } from "@/lib/types"
import { PrecioField } from "./PrecioField"
import { PreciosPorMaterial } from "./PreciosPorMaterial"
import { CostosAdicionalesEditor } from "./CostosAdicionalesEditor"
import { DescuentoProveedorField } from "./DescuentoProveedorField"
import { ResumenCostos } from "./ResumenCostos"

interface PreciosTabProps {
    precios: ConfiguracionPrecios
    costosCalculados: CostosCalculadosCotizador | null
    errorCosteo: string | null
    onUpdatePrecios: (precios: ConfiguracionPrecios) => void
    descuentoProveedor: DescuentoProveedorObra
    onUpdateDescuentoProveedor: (descuento: DescuentoProveedorObra) => void
}

type PrecioNumericKey = {
    [K in keyof ConfiguracionPrecios]: ConfiguracionPrecios[K] extends number ? K : never
}[keyof ConfiguracionPrecios]

interface PrecioFieldConfig {
    key: PrecioNumericKey
    label: string
}

const PERFILES_FIELDS: readonly PrecioFieldConfig[] = [
    { key: "precioCabezal", label: "Cabezal" },
    { key: "precioSillar", label: "Sillar" },
    { key: "precioJamba", label: "Jamba" },
    { key: "precioEnganche", label: "Enganche" },
    { key: "precioTraslape", label: "Traslape" },
    { key: "precioHorizontalSuperior", label: "Horizontal Superior" },
    { key: "precioHorizontalInferior", label: "Horizontal Inferior" },
]

const ACCESORIOS_FIELDS: readonly PrecioFieldConfig[] = [
    { key: "precioRodachina", label: "Rodachina (general)" },
    { key: "precioGuia", label: "Guía" },
    { key: "precioCerradura", label: "Cerradura (general)" },
    { key: "precioTornillo8mm", label: "Tornillo 8mm" },
    { key: "precioTornillo10mm", label: "Tornillo 10mm" },
]

export function PreciosTab({
    precios,
    costosCalculados,
    errorCosteo,
    onUpdatePrecios,
    descuentoProveedor,
    onUpdateDescuentoProveedor,
}: PreciosTabProps) {
    const update = (field: keyof ConfiguracionPrecios, value: number | string) => {
        onUpdatePrecios({ ...precios, [field]: value })
    }

    const renderFields = (fields: readonly PrecioFieldConfig[]) =>
        fields.map(({ key, label }) => (
            <PrecioField
                key={key}
                id={key}
                label={label}
                value={precios[key]}
                onChange={(value) => update(key, value)}
            />
        ))

    return (
        <Card>
            <CardHeader>
                <CardTitle>Configuración de Precios</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <SectionTitle>Perfiles (Barra 6m)</SectionTitle>
                        <div className="grid grid-cols-2 gap-4">{renderFields(PERFILES_FIELDS)}</div>

                        <SectionTitle className="mt-6">Vidrio y Empaque</SectionTitle>
                        <div className="grid grid-cols-2 gap-4">
                            <PrecioField
                                id="precioVidrioLamina"
                                label="Precio general vidrio (por lámina)"
                                value={precios.precioVidrioLamina}
                                onChange={(value) => update("precioVidrioLamina", value)}
                            />
                            <div className="space-y-2">
                                <Label htmlFor="tamanoLamina">Tamaño de Lámina</Label>
                                <NativeSelect
                                    id="tamanoLamina"
                                    value={precios.tamanoLamina || "2500x3600"}
                                    onChange={(e) => update("tamanoLamina", e.target.value)}
                                >
                                    {Object.entries(TAMANOS_LAMINA).map(([key, value]) => (
                                        <option key={key} value={key}>
                                            {value.label}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <PrecioField
                                id="precioEmpaque"
                                label="Precio Empaque (metro)"
                                value={precios.precioEmpaque}
                                onChange={(value) => update("precioEmpaque", value)}
                            />
                            <PrecioField
                                id="kerfVidrio"
                                label="Kerf de corte (mm)"
                                value={precios.kerfVidrio}
                                onChange={(value) => update("kerfVidrio", value)}
                            />
                            <PrecioField
                                id="minRestoVidrio"
                                label="Mínimo resto (mm)"
                                value={precios.minRestoVidrio}
                                onChange={(value) => update("minRestoVidrio", value)}
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <SectionTitle>Accesorios</SectionTitle>
                        <div className="grid grid-cols-2 gap-4">{renderFields(ACCESORIOS_FIELDS)}</div>
                    </div>

                    <PreciosPorMaterial precios={precios} onUpdatePrecios={onUpdatePrecios} />

                    <div className="space-y-4 border-t pt-6 md:col-span-2">
                        <SectionTitle>Puerta Alumina</SectionTitle>
                        <PreciosPuertaAlumina
                            idPrefijo="cotizador-puerta"
                            preciosPerfilPuerta={precios.preciosPerfilPuerta}
                            preciosAccesorioPuerta={precios.preciosAccesorioPuerta}
                            onChange={(cambios) => onUpdatePrecios({ ...precios, ...cambios })}
                        />
                    </div>

                    <div className="border-t pt-6 md:col-span-2">
                        <SectionTitle className="mb-4">Descuento de Proveedor</SectionTitle>
                        <DescuentoProveedorField
                            habitual={precios.descuentoProveedor}
                            descuento={descuentoProveedor}
                            onChange={onUpdateDescuentoProveedor}
                        />
                    </div>

                    <div className="border-t pt-6 md:col-span-2">
                        <SectionTitle className="mb-4">Costos Globales del Proyecto</SectionTitle>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <PrecioField
                                id="manoDeObra"
                                label="Mano de Obra ($/m²)"
                                value={precios.manoDeObra}
                                onChange={(value) => update("manoDeObra", value)}
                                hint={`Se multiplicará por el área total (${formatArea(costosCalculados?.areaTotal)})`}
                            />
                            <PrecioField
                                id="imprevistos"
                                label="Imprevistos (%)"
                                value={precios.imprevistos}
                                onChange={(value) => update("imprevistos", value)}
                                hint="Se aplica sobre el costo de producción (materiales + M.O. + transporte + overhead)"
                            />
                            <PrecioField
                                id="utilidad"
                                label="Utilidad (%)"
                                value={precios.utilidad}
                                onChange={(value) => update("utilidad", value)}
                            />
                        </div>
                    </div>

                    <CostosAdicionalesEditor
                        costos={precios.costosAdicionales || []}
                        onChange={(costosAdicionales) => onUpdatePrecios({ ...precios, costosAdicionales })}
                    />

                    {errorCosteo && (
                        <div className="mt-8 p-4 bg-destructive/10 border border-destructive rounded-lg text-sm text-destructive md:col-span-2">
                            {errorCosteo}
                        </div>
                    )}

                    {costosCalculados && (
                        <ResumenCostos costos={costosCalculados} utilidadPorcentaje={precios.utilidad} />
                    )}
                </div>
            </CardContent>
        </Card>
    )
}
