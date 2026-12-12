---
type: print
project: "[[Impresora 3D]]"
modelo: "[[Mercusys MS105G - soporte Underware]]"
fecha: 2026-11-27
resultado:
calidad:
filamento: PLA blanco (laminado con el perfil "Elegoo PLA+ Negro")
boquilla: 200
cama: 60
altura_capa: 0.2
tiempo: 2h 9m (estimado)
gramos: 23.88
carpeta: http://192.168.1.15:8900/files/Disco/30-39_Creativo/31_3D_Modeling_Printing/31.04_Impresiones/2026-11-27%20Soporte%20Mercusys%20MS105G
fotos:
  - 2026-11-27 18-48 capa superior.jpg
  - 2026-11-27 21-03 terminada.jpg
cover:
tags:
  - sobreextrusion
related:
  - "[[Project Management/Tasks/Calibrar e-steps y PID - borakq]]"
  - "[[Project Management/Tasks/Calibrar el PLA en OrcaSlicer - 6u11ue]]"
  - "[[Project Management/Reference/Impresión 3D - Guía de puesta en marcha y calibración - mra9gg]]"
  - "[[Project Management/Reference/Ender 3 Max - Ficha y configuración de mi impresora - 08bpw8]]"
---
# 2026-11-27 Soporte Mercusys MS105G

Placa y tres conectores en una sola tanda, G-code `MercusysSoporte.gcode` (perfiles "process template @Creality Creality Ender-3 0.4 nozzle" y filamento "Elegoo PLA+ Negro"). Las fotos están en la carpeta de la impresión: la de las 18:48 es la capa superior de la placa con la impresión aún en marcha, la de las 21:03 es la tanda terminada.

## Bien
- Adhesión buena, nada se levantó.
- Los conectores salieron enteros.
- Vista de lejos, la superficie superior queda aceptable.

## Mal
- **Agujeros**: borde levantado y ondas alrededor de cada agujero en la capa superior; los agujeros grandes salen deformes en vez de redondos.
- **Esquinas** de la placa algo abultadas.
- **Líneas** de la capa superior con crestas en vez de planas y unidas.
- **Manchas oscuras**: plástico quemado de la boquilla que se va depositando al rozar el material que sobra.
- Hilos entre los conectores (ya conocido, ver la tarea de secar el PLA).

## Diagnóstico
Todo apunta a **sobreextrusión**: sale más plástico del que cabe en cada capa. El sobrante se amontona donde las líneas chocan con el perímetro de un agujero y la boquilla lo arrastra. Como la foto es de la capa superior y no de la primera, la altura de la boquilla no es la causa.

Sospechosos, por orden:
1. **E-steps sin calibrar**. Lleva un extrusor de doble engranaje que no es el de serie y nunca se han medido los pasos. Si empuja de más, todo lo demás sale mal.
2. **Perfil de filamento equivocado**: se laminó con "Elegoo PLA+ Negro" (flujo 0,98, 200 °C) para el PLA blanco. La torre de temperatura del blanco dio 210-215 °C.
3. **Linear Advance**: el G-code manda `M900 K0.04`. Para un Bowden es casi nada (lo normal es de 0,2 a 1), y no se sabe si el firmware de Marc lo tiene. Explica las esquinas abultadas.
4. `xy_hole_compensation = 0`: los agujeros saldrán algo menores que en el diseño. No es un fallo, pero ajustarlo si son para tornillos.

## La próxima vez
- [ ] Calibrar e-steps ([[Calibrar e-steps y PID - borakq]]).
- [ ] Limpiar la boquilla en caliente con cepillo de latón y quitar la costra de plástico quemado.
- [ ] Crear el perfil de filamento del PLA blanco y no reutilizar el de Elegoo.
- [ ] Flujo y Pressure Advance en OrcaSlicer ([[Calibrar el PLA en OrcaSlicer - 6u11ue]]). La prueba de Pressure Advance también sirve para saber si el firmware tiene Linear Advance: si todas las líneas salen iguales, no lo tiene.
- [ ] Si tras calibrar e-steps y flujo siguen los bordes alrededor de los agujeros, revisar la altura de la boquilla.
