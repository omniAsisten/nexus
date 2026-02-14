import { NextRequest, NextResponse } from 'next/server';

interface CampaignRequest {
  goal: 'nurture' | 'sell' | 'invite' | 'introduction';
  audience: string;
  tone: 'professional' | 'friendly' | 'urgent';
  senderName: string;
  hook?: string; // Optional context like "Free Ebook" or "Audit"
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as CampaignRequest;
    const { goal, tone, senderName, hook } = body;

    // Simulate AI Delay for UX
    await new Promise(r => setTimeout(r, 1500));

    let subject = '';
    let emailBody = '';

    // Smart Template Engine
    switch (goal) {
      case 'nurture':
        subject = hook ? `🎁 Te tengo un regalo: ${hook}` : 'Una herramienta útil para tu comunidad';
        emailBody = `Hola {{name}},

Espero que estés teniendo una excelente semana.

Sé que administrar una comunidad conlleva mil desafíos diarios, desde la mantención hasta la convivencia. Por eso, quise compartir contigo algo que podría facilitarte la vida.

${hook ? `He preparado este recurso: **${hook}**, que te ayudará a optimizar tiempos.` : 'Estamos compartiendo recursos gratuitos para administradores proactivos como tú.'}

No hay letra chica ni costo. Solo quiero aportar valor a tu gestión.

¿Te gustaría que te lo envíe?

Saludos cordiales,
${senderName}
Omniasisten`;
        break;

      case 'sell':
        subject = '¿Podemos mejorar la gestión de tu comunidad?';
        emailBody = `Hola {{name}},

He notado que gestionas comunidades importantes y quería preguntarte: ¿Sientes que pierdes mucho tiempo en tareas repetitivas?

En Ediflow, ayudamos a administradores como tú a automatizar lo aburrido para que puedan enfocarse en lo importante: las personas.

Me encantaría mostrarte en 10 minutos cómo podrías ahorrar hasta 15 horas semanales de gestión.

¿Tienes un espacio este jueves?

Atentamente,
${senderName}`;
        break;

      case 'invite':
         subject = `Invitación exclusiva: Webinar para Administradores`;
         emailBody = `Hola {{name}},

Este martes organizaremos una sesión exclusiva sobre "Cómo evitar multas en la nueva Ley de Copropiedad".

Como sé que estás activo en el rubro, pensé en ti inmediatamente.

${hook ? `Hablaremos específicamente de: ${hook}.` : 'Analizaremos los errores más comunes que cometen los administradores hoy.'}

¿Te reservo un cupo? Es 100% online y gratuito.

Un abrazo,
${senderName}`;
        break;
        
      default: // Introduction
        subject = 'Conectando con colegas del rubro';
        emailBody = `Hola {{name}},

Vi tu perfil en el registro de administradores y quise saludarte. Siempre es bueno conectar con otros profesionales del sector inmobiliario.

Si alguna vez necesitas apoyo con tecnología para tus comunidades o simplemente quieres intercambiar datos, aquí estoy.

¡Mucho éxito en tu gestión!

${senderName}
Omniasisten`;
    }

    // Tone Modifiers (Simple heuristic)
    if (tone === 'urgent') {
        subject = `[IMPORTANTE] ${subject}`;
        emailBody = emailBody.replace('Espero que estés teniendo una excelente semana.', 'Te escribo brevemente porque esto es relevante.');
    } else if (tone === 'friendly') {
        emailBody = emailBody.replace('Saludos cordiales,', 'Un gran abrazo,');
    }

    return NextResponse.json({ subject, body: emailBody });

  } catch (error) {
    console.error('AI Generation Error:', error);
    return NextResponse.json({ error: 'Failed to generate content' }, { status: 500 });
  }
}
