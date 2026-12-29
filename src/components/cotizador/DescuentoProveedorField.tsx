"use client"

import { PorcentajeInput } from "@/components/common/PorcentajeInput"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import type { DescuentoProveedorObra } from "@/lib/types"

interface DescuentoProveedorFieldProps {
    habitual: number
    descuento: DescuentoProveedorObra
    onChange: (descuento: DescuentoProveedorObra) => void
}

export function DescuentoProveedorField({ habitual, descuento, onChange }: DescuentoProveedorFieldProps) {
    const { porcentaje, bajaPrecioCliente } = descuento

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
                <Label htmlFor="descuentoProveedorObra">Descuento de proveedor en esta cotización (%)</Label>
                <PorcentajeInput
                    id="descuentoProveedorObra"
                    aria-describedby="descuentoProveedorObra-ayuda"
                    value={porcentaje}
                    habitual={habitual}
                    onValueChange={(valor) => onChange({ ...descuento, porcentaje: valor })}
                />
                <p id="descuentoProveedorObra-ayuda" className="text-xs text-muted-foreground">
                    {porcentaje === undefined
                        ? "De 0 a 100. Usa el habitual de Admin → Precios."
                        : `De 0 a 100, solo para esta cotización. El habitual es ${habitual} %.`}
                </p>
                {porcentaje !== undefined && (
                    <Button variant="outline" size="sm" onClick={() => onChange({ bajaPrecioCliente })}>
                        Usar el habitual
                    </Button>
                )}
            </div>

            <div className="space-y-2">
                <div className="flex items-center gap-2">
                    <Switch
                        id="descuentoProveedorAlCliente"
                        aria-describedby="descuentoProveedorAlCliente-ayuda"
                        checked={bajaPrecioCliente}
                        onCheckedChange={(checked) => onChange({ ...descuento, bajaPrecioCliente: checked })}
                    />
                    <Label htmlFor="descuentoProveedorAlCliente">Bajar el precio al cliente</Label>
                </div>
                <p id="descuentoProveedorAlCliente-ayuda" className="text-xs text-muted-foreground">
                    {bajaPrecioCliente
                        ? "El ahorro se descuenta del precio al cliente."
                        : "El taller se queda con el ahorro: el precio al cliente no cambia."}
                </p>
            </div>
        </div>
    )
}
