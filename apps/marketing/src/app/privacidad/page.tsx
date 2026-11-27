import type { Metadata } from "next";
import { LegalDoc } from "@/components/LegalDoc";

export const metadata: Metadata = {
  title: "Política de Privacidad | nucleoflow",
  description: "Cómo tratamos datos personales en nucleoflow.",
};

export default function PrivacidadPage() {
  return (
    <LegalDoc title="Política de Privacidad" updated="25 de noviembre de 2026">
      <section>
        <h2 className="font-serif text-[22px] text-ink">1. Responsable</h2>
        <p>
          El responsable del tratamiento de los datos de la cuenta (panel) es la
          organización que contrata nucleoflow, en calidad de responsable
          frente a sus clientes finales. nucleoflow actúa como encargado
          del tratamiento respecto a esos datos de mensajería, salvo donde la ley
          diga lo contrario.
        </p>
      </section>

      <section>
        <h2 className="font-serif text-[22px] text-ink">2. Datos que tratamos</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Cuenta: email, nombre, rol, organización.</li>
          <li>
            Mensajería: contactos, conversaciones, mensajes, adjuntos, plantillas
            y metadatos técnicos (ids de proveedor, estados de entrega).
          </li>
          <li>
            Canales: identificadores Meta (phone number id, WABA) o credenciales
            BYO cifradas/almacenadas solo en servidor.
          </li>
          <li>Uso de IA opcional: prompts/sugerencias si activas asistentes.</li>
        </ul>
      </section>

      <section>
        <h2 className="font-serif text-[22px] text-ink">3. Finalidades</h2>
        <p>
          Prestar el servicio de inbox, automatizaciones, plantillas, analítica
          básica, seguridad (firma de webhooks, outbox) y soporte. No vendemos
          listas de contactos.
        </p>
      </section>

      <section>
        <h2 className="font-serif text-[22px] text-ink">4. Encargados y terceros</h2>
        <p>
          Usamos infraestructura cloud (p. ej. Supabase/Postgres, almacenamiento
          de media) y, si conectas Meta Cloud u otro proveedor WhatsApp, esos
          proveedores tratan datos según sus propias condiciones. Si usas
          Evolution/Baileys BYO, el tratamiento ocurre también en tu instancia.
        </p>
      </section>

      <section>
        <h2 className="font-serif text-[22px] text-ink">5. Conservación y derechos</h2>
        <p>
          Conservamos los datos mientras la organización tenga cuenta activa y
          los plazos legales aplicables. Puedes solicitar acceso, rectificación o
          borrado a través del owner de la organización o del canal de soporte.
        </p>
      </section>

      <section>
        <h2 className="font-serif text-[22px] text-ink">6. Contacto</h2>
        <p>
          Para ejercer derechos RGPD/LOPDGDD, contacta al administrador de tu
          organización nucleoflow.
        </p>
      </section>
    </LegalDoc>
  );
}
