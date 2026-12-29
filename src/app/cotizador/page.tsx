"use client"

import { Suspense, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, Download } from "lucide-react"
import { useProyecto } from "@/hooks/useProyecto"
import { useCotizador } from "@/hooks/useCotizador"
import { useContenidoCotizacion } from "@/hooks/useContenidoCotizacion"
import { useDescargaPdf } from "@/hooks/useDescargaPdf"
import { useVersionesCotizacion } from "@/hooks/useVersionesCotizacion"
import { armarDocumentoCotizacion } from "@/lib/pdf/cotizacion-modelo"
import { nombreArchivoPdf } from "@/lib/pdf/descargar"
import { preciosPuertaSinCargar } from "@/lib/precios"
import { documentoDeVersion } from "@/lib/versiones-cotizacion"
import type { DescuentoProveedorObra, DocumentoCotizacion, VersionCotizacion } from "@/lib/types"
import { ConfiguracionTab } from "@/components/cotizador/ConfiguracionTab"
import { ContenidoTab } from "@/components/cotizador/ContenidoTab"
import { PreciosTab } from "@/components/cotizador/PreciosTab"
import { VistaPreviaTab } from "@/components/cotizador/VistaPreviaTab"
import { VersionesPdf } from "@/components/cotizador/VersionesPdf"
import { AvisoPreciosPuerta } from "@/components/cotizador/AvisoPreciosPuerta"
import { Loading } from "@/components/cotizador/Loading"

function CotizadorContent() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const proyectoId = searchParams.get("id")

    const { proyecto, update } = useProyecto(proyectoId)
    const { config, precios, fotos, costosCalculados, errorCosteo, parametrosPuerta, updateConfig, updatePrecios } = useCotizador(proyecto)
    const { form: contenidoForm, valores: contenido, status: contenidoStatus } = useContenidoCotizacion(proyecto, update)


    const { descargar: descargarPdf, generando: generandoPdf, error: errorPdf } = useDescargaPdf()
    const versiones = useVersionesCotizacion(proyecto, update)
    // Aquí y no en la pestaña Precios: el aviso debe seguir a la vista en la vista previa.
    const [descuentoSinGuardar, setDescuentoSinGuardar] = useState(false)

    if (!proyecto || !config || !precios || !parametrosPuerta || !contenido) {
        return <Loading />
    }

    const preciosFaltantes = proyecto.puertas.length > 0 ? preciosPuertaSinCargar(precios, parametrosPuerta) : []
    // Con valores pedidos y sin costeo saldría una cotización sin total: no se descarga ni se guarda.
    const sinTotal = errorCosteo !== null && contenido.mostrarValores
    // Lo mismo alimenta la vista previa y el PDF.
    const documento = armarDocumentoCotizacion({ proyecto, empresa: config, costos: costosCalculados, contenido, fotos })
    const descargarDocumento = (paraDescargar: DocumentoCotizacion) =>
        descargarPdf(
            async () => (await import("@/components/pdf/CotizacionPdf")).crearCotizacionPdf(paraDescargar),
            nombreArchivoPdf("Cotizacion", paraDescargar.proyecto),
        )
    const handleGenerarPDF = async () => {
        if (await descargarDocumento(documento)) versiones.registrar(documento)
    }
    const handleDescuentoProveedor = async (descuentoProveedor: DescuentoProveedorObra) =>
        setDescuentoSinGuardar(!(await update({ descuentoProveedor })))
    const handleDescargarVersion = (version: VersionCotizacion) => descargarDocumento(documentoDeVersion(version, { logo: config.logo, firma: config.firma, fotos }))

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" aria-label="Volver a la calculadora" onClick={() => router.push(`/calculators?id=${proyectoId}`)}>
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <div>
                        <h1 className="text-title font-bold tracking-tight">Cotizador</h1>
                        <p className="text-sm text-muted-foreground">Proyecto: {proyecto.nombre}</p>
                    </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                    <Button onClick={handleGenerarPDF} disabled={generandoPdf || sinTotal}>
                        <Download className="h-4 w-4 mr-2" />
                        {generandoPdf ? "Generando PDF…" : "Descargar PDF"}
                    </Button>
                    {errorPdf && <p role="alert" className="text-sm text-destructive">{errorPdf}</p>}
                </div>
            </div>

            {sinTotal && (
                <div role="alert" className="rounded-lg border border-destructive bg-destructive/10 p-4 text-sm text-destructive">
                    <p className="font-medium">No se puede descargar la cotización: falta el total.</p>
                    <p>{errorCosteo}</p>
                </div>
            )}
            {descuentoSinGuardar && (
                <p role="alert" className="rounded-lg border border-destructive bg-destructive/10 p-4 text-sm text-destructive">
                    No se pudo guardar el descuento de proveedor: al volver a abrir el proyecto saldrá el precio anterior.
                </p>
            )}
            <AvisoPreciosPuerta faltantes={preciosFaltantes} />

            <Tabs defaultValue="configuracion" className="space-y-4">
                <TabsList className="grid h-auto w-full grid-cols-2 sm:inline-flex sm:w-fit">
                    <TabsTrigger value="configuracion">Configuración</TabsTrigger>
                    <TabsTrigger value="contenido">Contenido</TabsTrigger>
                    <TabsTrigger value="precios">Precios</TabsTrigger>
                    <TabsTrigger value="vista-previa">Vista Previa</TabsTrigger>
                </TabsList>

                <TabsContent value="configuracion">
                    <ConfiguracionTab config={config} onSave={updateConfig} />
                </TabsContent>

                <TabsContent value="contenido">
                    <ContenidoTab form={contenidoForm} status={contenidoStatus} />
                </TabsContent>

                <TabsContent value="precios">
                    <PreciosTab
                        precios={precios}
                        costosCalculados={costosCalculados}
                        errorCosteo={errorCosteo}
                        onUpdatePrecios={updatePrecios}
                        descuentoProveedor={proyecto.descuentoProveedor}
                        onUpdateDescuentoProveedor={handleDescuentoProveedor}
                    />
                </TabsContent>

                <TabsContent value="vista-previa">
                    <div className="space-y-4">
                        <VersionesPdf
                            versiones={versiones.versiones}
                            generando={generandoPdf}
                            onDescargar={handleDescargarVersion}
                            onGuardar={versiones.guardar}
                            onSoltar={versiones.soltar}
                        />
                        <VistaPreviaTab documento={documento} />
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    )
}

export default function CotizadorPage() {
    return (
        <Suspense fallback={<Loading />}>
            <CotizadorContent />
        </Suspense>
    )
}
