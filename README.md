# Penalty Clash

## Descripción

Penalty Clash es un juego diario de penales para Reddit, creado con Devvit Web y Phaser. Cada partida propone cinco disparos con apuntado libre mediante mouse o toque.

## Integración con Reddit

El primer resultado de cada usuario autenticado durante el día se registra en
la clasificación Top 10. Las partidas posteriores funcionan como práctica y no
reemplazan la puntuación original.

La identidad del jugador se obtiene directamente desde el contexto de Reddit,
sin solicitar cuentas externas. Al finalizar, el resultado puede copiarse para
compartirlo en los comentarios.

## Cómo jugar

1. Elige una selección.
2. Pulsa **JUGAR RETO** o **PRACTICAR**.
3. Apunta dentro del arco.
4. Haz clic o toca para disparar.
5. Completa los cinco penales.
6. Consulta la clasificación y comparte tu resultado.

## Funcionalidades

- Seis selecciones: Portugal, Argentina, Brasil, España, Francia y Alemania.
- Apuntado libre dentro del arco.
- Portero que reacciona a zonas altas, medias y bajas.
- Cinco disparos por partida.
- Reto diario con resultado inicial persistente.
- Clasificación diaria Top 10 mediante Redis de Devvit.
- Modo invitado sin persistencia.
- Modo práctica después del primer resultado diario.
- Modal de clasificación y copia de resultado para comentarios.
- Diseño responsive para móvil y escritorio.

## Tecnologías

- Reddit Devvit Web
- Phaser
- TypeScript
- Vite
- Redis de Devvit
- Hono

## Arquitectura

- `src/client`: interfaz Phaser, splash inline, servicios de cliente y recursos del juego.
- `src/server`: endpoints HTTP y lógica de integración con Devvit.
- `src/shared`: contratos TypeScript compartidos entre cliente y servidor.

Escenas principales:

- `Boot`
- `Preloader`
- `MainMenu`
- `Game`
- `GameOver`

## Modelo de datos diario

El servidor mantiene una clasificación diaria, un intento por usuario y el
nombre visible asociado. El primer intento válido del día se registra de forma
atómica.

Los datos diarios almacenados en Redis tienen una expiración aproximada de
30 días. El cliente recibe únicamente posiciones, nombres visibles y goles;
nunca identificadores internos.

## Desarrollo local y playtest

```bash
npm install
npm run dev
npm run type-check
npm run lint
npm run build
```

## Pruebas

Las validaciones automáticas incluyen comprobación de tipos, lint y build. Las pruebas manuales deben cubrir el apuntado táctil y con mouse, las cinco rondas, los modales de clasificación, la copia de resultado, el flujo de invitado y el primer resultado diario seguido de una práctica.

## Privacidad y seguridad

- No utiliza cuentas externas.
- La identidad se obtiene del contexto de Reddit en el servidor.
- No expone `userId` al cliente.
- No acepta username enviado por el cliente.
- Los invitados pueden jugar sin que su resultado se guarde.

## Limitaciones conocidas

- El reto diario se calcula en UTC.
- Los empates siguen el orden estable entregado por Redis.
- La persistencia y la clasificación requieren Reddit y Redis de Devvit disponibles.


## Soporte

Los errores o problemas de funcionamiento pueden reportarse mediante Modmail
en la comunidad oficial de Penalty Clash.


## Autor o equipo

Desarrollado para la hackatón **Reddit Games with a Hook**.
