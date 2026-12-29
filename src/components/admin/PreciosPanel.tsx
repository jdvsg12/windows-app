"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CERRADURAS, RODACHINAS, TAMANOS_LAMINA, type TamanoLamina } from "@/lib/types"
import { Save, RotateCcw } from "lucide-react"
import { PorcentajeInput } from "@/components/common/PorcentajeInput"
import { NumberField } from "./NumberField"
import { PreciosPorTipo } from "./PreciosPorTipo"
import { PreciosPuertaAlumina } from "./PreciosPuertaAlumina"
import { PreciosVidrioTabla } from "./PreciosVidrioTabla"
import { RecargosColorAluminio } from "./RecargosColorAluminio"
import { usePreciosForm, type PreciosFormData } from "./usePreciosForm"
import { FormSkeleton } from "@/components/common/FormSkeleton"

type NumericPrecioKey = Exclude<
    keyof PreciosFormData,
    | "tamanoLamina"
    | "preciosVidrio"
    | "recargosColorAluminio"
    | "preciosCerradura"
    | "preciosRodachina"
    | "preciosPerfilPuerta"
    | "preciosAccesorioPuerta"
>

interface NumericFieldConfig {
    key: NumericPrecioKey
    label: string
}

const PERFILES_FIELDS: readonly NumericFieldConfig[] = [
    { key: "precioCabezal", label: "Cabezal" },
    { key: "precioSillar", label: "Sillar" },
    { key: "precioJamba", label: "Jamba" },
    { key: "precioEnganche", label: "Enganche" },
    { key: "precioTraslape", label: "Traslape" },
    { key: "precioHorizontalSuperior", label: "Horizontal Superior" },
    { key: "precioHorizontalInferior", label: "Horizontal Inferior" },
    { key: "precioGuia", label: "Guía" },
]

const ACCESORIOS_FIELDS: readonly NumericFieldConfig[] = [
    { key: "precioRodachina", label: "Rodachina (precio general)" },
    { key: "precioCerradura", label: "Cerradura (precio general)" },
    { key: "precioTornillo8mm", label: "Tornillo 8mm" },
    { key: "precioTornillo10mm", label: "Tornillo 10mm" },
    { key: "precioEmpaque", label: "Empaque (metro)" },
]

const COSTOS_FIELDS: readonly NumericFieldConfig[] = [
    { key: "manoDeObra", label: "Mano de Obra (por m²)" },
    { key: "imprevistos", label: "Imprevistos (%)" },
    { key: "utilidad", label: "Utilidad (%)" },
]

export function PreciosPanel() {
    const {
        formData,
        loading,
        saved,
        handleChange,
        handlePrecioVidrioChange,
        handlePrecioCerraduraChange,
        handlePrecioRodachinaChange,
        handlePreciosPuertaChange,
        handleRecargoColorChange,
        handleSave,
        handleReset,
    } = usePreciosForm()

    const renderFields = (fields: readonly NumericFieldConfig[]) =>
        fields.map(({ key, label }) => (
            <NumberField
                key={key}
                id={key}
                label={label}
                value={formData[key]}
                onChange={(value) => handleChange(key, value)}
            />
        ))

    if (loading) return <FormSkeleton />

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Perfiles (precios por unidad - metros)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">{renderFields(PERFILES_FIELDS)}</div>
                    <RecargosColorAluminio
                        recargos={formData.recargosColorAluminio}
                        onChange={handleRecargoColorChange}
                    />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Accesorios (precios por unidad)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">{renderFields(ACCESORIOS_FIELDS)}</div>
                    <PreciosPorTipo
                        titulo="Cerradura por tipo"
                        idPrefijo="admin-cerradura"
                        opciones={CERRADURAS}
                        precios={formData.preciosCerradura}
                        precioGeneral={formData.precioCerradura}
                        onChange={handlePrecioCerraduraChange}
                    />
                    <PreciosPorTipo
                        titulo="Rodachina por tipo"
                        idPrefijo="admin-rodachina"
                        opciones={RODACHINAS}
                        precios={formData.preciosRodachina}
                        precioGeneral={formData.precioRodachina}
                        onChange={handlePrecioRodachinaChange}
                    />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Puerta Alumina</CardTitle>
                </CardHeader>
                <CardContent>
                    <PreciosPuertaAlumina
                        idPrefijo="admin-puerta"
                        preciosPerfilPuerta={formData.preciosPerfilPuerta}
                        preciosAccesorioPuerta={formData.preciosAccesorioPuerta}
                        onChange={handlePreciosPuertaChange}
                    />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Vidrio</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <NumberField
                            id="precioVidrioLamina"
                            label="Precio general por lámina"
                            hint="Se usa cuando un color y calibre no tiene precio propio"
                            value={formData.precioVidrioLamina}
                            onChange={(value) => handleChange("precioVidrioLamina", value)}
                        />
                        <NumberField
                            id="precioSandblasting"
                            label="Sandblasting (por m²)"
                            value={formData.precioSandblasting}
                            onChange={(value) => handleChange("precioSandblasting", value)}
                        />
                        <div className="space-y-2">
                            <Label htmlFor="tamanoLamina">Tamaño de lámina</Label>
                            <Select
                                value={formData.tamanoLamina}
                                onValueChange={(value) => handleChange("tamanoLamina", value as TamanoLamina)}
                            >
                                <SelectTrigger id="tamanoLamina">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {Object.entries(TAMANOS_LAMINA).map(([key, { label }]) => (
                                        <SelectItem key={key} value={key}>
                                            {label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <NumberField
                            id="kerfVidrio"
                            label="Kerf de corte (mm)"
                            value={formData.kerfVidrio}
                            onChange={(value) => handleChange("kerfVidrio", value)}
                        />
                        <NumberField
                            id="minRestoVidrio"
                            label="Mínimo resto reutilizable (mm)"
                            value={formData.minRestoVidrio}
                            onChange={(value) => handleChange("minRestoVidrio", value)}
                        />
                    </div>
                    <PreciosVidrioTabla
                        precios={formData.preciosVidrio}
                        precioGeneral={formData.precioVidrioLamina}
                        onChange={handlePrecioVidrioChange}
                    />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Mano de Obra y Margen</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {renderFields(COSTOS_FIELDS)}
                    <div className="space-y-2">
                        <Label htmlFor="descuentoProveedor">Descuento de proveedor (%)</Label>
                        <PorcentajeInput
                            id="descuentoProveedor"
                            aria-describedby="descuentoProveedor-ayuda"
                            value={formData.descuentoProveedor}
                            onValueChange={(value) => handleChange("descuentoProveedor", value)}
                        />
                        <p id="descuentoProveedor-ayuda" className="text-xs text-muted-foreground">
                            De 0 a 100, sobre el precio de lista de todos los materiales. Cada cotización puede ajustarlo.
                        </p>
                    </div>
                </CardContent>
            </Card>

            <div className="flex justify-end gap-4">
                <Button variant="outline" onClick={handleReset} className="gap-2">
                    <RotateCcw className="h-4 w-4" />
                    Restablecer Valores
                </Button>
                <Button onClick={handleSave} className="gap-2">
                    <Save className="h-4 w-4" />
                    {saved ? "Guardado!" : "Guardar Cambios"}
                </Button>
            </div>
        </div>
    )
}
