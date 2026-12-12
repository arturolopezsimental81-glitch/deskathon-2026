# Voz en off del video de zene

## Archivos
- zene-voz-completa.m4a: un solo audio de corrido de 1:48. Tiene 1 s de silencio entre tramos. Es mono a 48 kHz y mide -17 LUFS con pico de -1 dB.
- zene-voz-alineada-a-la-guia.m4a: dura 2:00 y cada tramo empieza en su segundo del corte de trabajo. Úsalo si quieres soltarlo directo en la línea de tiempo.

Es seca: sin música, sin reverb y sin efectos.

## Frases sueltas para reemplazar (11 dic, noche)
Las pidió Miguel para cambiarlas por las de ahora. Misma voz, secas, mono a 48 kHz, unos -16.5 LUFS con pico de -1 dB.

```
Archivo           Dura     Texto
voz-gancho.m4a     2.6 s   «Esto salió de dos frases.»
voz-celular.m4a   10.6 s   «La comparte con un QR. Sus alumnos la abren en el celular, la recorren en primera persona o la ponen sobre la mesa con realidad aumentada.»
voz-deska.m4a      9.8 s   «Y vive en Deska. Otro agente le pide una escena a zene y la deja en el panel Mis escenas, con su enlace y su QR.»
```

Se eligió la mejor de dos tomas por frase y se transcribieron ya recortadas: coinciden con el texto, con «zene» oído como «sin». Costo de las seis tomas: 0.028 USD.

## Cómo se hizo (va en el README)
Voz en off sintética: Gemini TTS de Google (modelo gemini-3.1-flash-tts-preview, voz Sulafat), generada desde el guion del equipo. Costo: unos 0.16 USD con las frases de reemplazo.

## Tiempos frente al corte de trabajo
```
Tramo  Marca  Dura    Nota
t1     0:00    3.2 s  cabe
t2     0:04    9.0 s  se pasa 1.0 s. En la versión alineada, t3 entra en 0:13.3 en vez de 0:12
t3     0:12    8.8 s  cabe
t4     0:22   22.9 s  entra justo, en 0:22.5
t5     0:45    7.8 s  cabe, entra en 0:45.9
t6     0:55    9.8 s  cabe con 10 s de sobra. Las tomas de celular pueden respirar
t7     1:15   19.7 s  cabe
t8     1:35   13.6 s  cabe
t9     1:52    5.0 s  cabe
```

## Notas de pronunciación
- «zene» se oye como «sin», igual que «scene» en inglés.
- «3D» se dice «tres de».
- «create scene» y «get share link» se dicen en inglés.
- «QR» se dice «cu erre».

## Revisión
Se transcribió el audio completo con un reconocedor local y coincide con el guion palabra por palabra. Aun así, escúchalo antes de montarlo.
