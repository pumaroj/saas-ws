# Disclaimer — canales WhatsApp no oficiales

**Audience:** Terms & Conditions / product copy  
**Policy:** [ADR-005](../decisions/ADR-005-multi-provider-whatsapp.md)

## Suggested Terms clause (ES)

> Además de la integración oficial con Meta WhatsApp Cloud API, nucleoflow puede permitir conectar instancias de terceros (p. ej. Evolution API) o puentes compatibles con motores de sesión no oficiales (p. ej. Baileys).  
> Esas vías **no están respaldadas por Meta**, pueden incumplir los términos de WhatsApp/Meta y pueden provocar la **suspensión o bloqueo** del número o de la cuenta.  
> Al activar un canal no oficial, el Cliente **declara conocer y asumir íntegramente ese riesgo**. nucleoflow no garantiza disponibilidad, entregabilidad ni continuidad de dichos canales, y no será responsable de bans, pérdidas de sesión, ni daños derivados de su uso.

## UI requirement

Before creating `whatsapp_evolution` or `whatsapp_baileys` channels, the product must show a warning and require an explicit risk acceptance checkbox.
