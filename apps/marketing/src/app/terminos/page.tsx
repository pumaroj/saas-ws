import type { Metadata } from "next";
import { LegalDoc } from "@/components/LegalDoc";

export const metadata: Metadata = {
  title: "Términos y Condiciones | nucleoflow",
  description:
    "Términos de uso de nucleoflow, incluida la cláusula sobre canales WhatsApp no oficiales.",
};

export default function TerminosPage() {
  return (
    <LegalDoc title="Términos y Condiciones" updated="25 de noviembre de 2026">
      <section>
        <h2 className="font-serif text-[22px] text-ink">1. Objeto</h2>
        <p>
          nucleoflow es un software multi-tenant que ayuda a organizaciones
          a gestionar conversaciones de atención y ventas, principalmente a
          través de WhatsApp y herramientas de asistencia. Al crear una cuenta o
          usar el servicio, aceptas estos Términos.
        </p>
      </section>

      <section>
        <h2 className="font-serif text-[22px] text-ink">2. Cuentas y organizaciones</h2>
        <p>
          Eres responsable de la exactitud de los datos de tu organización, de
          los accesos que concedas a miembros y del uso que hagan del panel. El
          propietario (owner) controla la facturación y los canales conectados.
        </p>
      </section>

      <section>
        <h2 className="font-serif text-[22px] text-ink">
          3. WhatsApp — Meta Cloud API (recomendado)
        </h2>
        <p>
          El camino por defecto es la{" "}
          <strong className="text-ink">WhatsApp Cloud API de Meta</strong>. Debes
          cumplir las políticas de Meta, obtener las autorizaciones necesarias
          (WABA, plantillas, consentimiento de usuarios finales) y mantener
          tokens y webhooks seguros. nucleoflow no es partner oficial de
          Meta salvo que se indique expresamente por escrito.
        </p>
      </section>

      <section className="rounded-2xl border border-ash bg-white/60 p-5">
        <h2 className="font-serif text-[22px] text-ink">
          4. Canales no oficiales (Evolution, Baileys y similares)
        </h2>
        <p className="mt-3">
          De forma opcional, puedes conectar instancias{" "}
          <strong className="text-ink">Evolution API</strong>, puentes{" "}
          <strong className="text-ink">Baileys</strong> u otros mecanismos basados
          en sesión de WhatsApp Web. Estos caminos{" "}
          <strong className="text-ink">no son el servicio oficial de Meta</strong>{" "}
          y pueden vulnerar los términos de WhatsApp/Meta.
        </p>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          <li>
            Riesgo de <strong className="text-ink">bloqueo o ban</strong> del
            número, pérdida de sesión, inestabilidad o limitación de funciones.
          </li>
          <li>
            nucleoflow{" "}
            <strong className="text-ink">no opera ni hospeda</strong> por defecto
            esas instancias (modelo BYO: traes tu URL / bridge).
          </li>
          <li>
            Al activar un canal no oficial (checkbox de riesgo en Canales),{" "}
            <strong className="text-ink">
              tu organización asume íntegramente ese riesgo
            </strong>
            , incluidas reclamaciones de terceros, interrupciones del servicio y
            pérdida de datos de conversación derivadas del proveedor no oficial.
          </li>
          <li>
            No afirmamos asociación, certificación ni respaldo de Meta respecto a
            estos caminos.
          </li>
        </ul>
        <p className="mt-4">
          Si no aceptas este riesgo, usa únicamente Meta Cloud API.
        </p>
      </section>

      <section>
        <h2 className="font-serif text-[22px] text-ink">5. Contenido y cumplimiento</h2>
        <p>
          Eres responsable del contenido enviado a tus contactos (marketing,
          autenticación, utilidad), del consentimiento y de las obligaciones
          locales (RGPD/LOPDGDD u otras). No debes usar el servicio para spam,
          fraude o actividades ilegales.
        </p>
      </section>

      <section>
        <h2 className="font-serif text-[22px] text-ink">6. Disponibilidad y datos</h2>
        <p>
          El servicio se ofrece «tal cual», con esfuerzo comercial razonable.
          Podemos modificar funciones, suspender cuentas por abuso o impago y
          conservar logs técnicos necesarios para seguridad y fiabilidad
          (webhooks, outbox, auditoría).
        </p>
      </section>

      <section>
        <h2 className="font-serif text-[22px] text-ink">7. Limitación de responsabilidad</h2>
        <p>
          En la medida permitida por la ley, nucleoflow no responde por
          daños indirectos, lucro cesante, pérdida de datos o baneos derivados
          del uso de canales no oficiales o de incumplimientos de políticas de
          Meta/WhatsApp por parte del cliente. La responsabilidad agregada, si
          existiera, se limita a las cuotas pagadas en los tres meses previos al
          incidente.
        </p>
      </section>

      <section>
        <h2 className="font-serif text-[22px] text-ink">8. Cambios</h2>
        <p>
          Podemos actualizar estos Términos. El uso continuado tras la
          publicación implica aceptación. Para dudas legales: contacta al
          administrador de tu cuenta o al correo de soporte que figure en el
          panel.
        </p>
      </section>
    </LegalDoc>
  );
}
