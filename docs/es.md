# Eight Sleep

Colchones Eight Sleep: presencia en cama, calefacción, temperatura y sueño

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Eight Sleep** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Eight Sleep no tiene API local: la integración usa la **nube** de Eight Sleep (la de la app móvil).

1. Abra la pestaña **Configuración** e introduzca el **correo** y la **contraseña** de su cuenta de Eight Sleep.
2. Opcional: cambie el **intervalo de actualización** (60 a 3600 segundos, 300 por defecto).
3. Guarde y use **Probar la conexión** para comprobar la cuenta.
4. En la pestaña **Descubrimiento**, añada los dispositivos encontrados.

## Dispositivos

Se crea un dispositivo por cada lado de la cama (izquierdo, derecho):

- **Presencia en cama** (solo lectura);
- **Calefacción** (encendido/apagado) y **Nivel de calefacción** (-100 frío a 100 caliente), controlables;
- **Temperatura de la cama** y **Temperatura de la habitación** (°C);
- **Puntuación de sueño** (0 a 100).

## Escenas y paneles

**Disparadores**

- _Presencia en cama modificada_: alguien se acostó o se levantó (filtro por lado y por cambio). Variables: `state`, `side`.
- _Sesión de sueño terminada_: variables `score`, `duration_minutes`, `side`.

La primera lectura tras un arranque no dispara nada: solo los cambios reales.

**Acciones**

- _Ajustar la calefacción de la cama_: enciende un lado a un nivel de -100 a 100.
- _Apagar la calefacción de la cama_.

**Widget** _Estado de la cama_: presencia y nivel de calefacción de cada lado, con un botón para apagar cada lado.

## Notas

La API de la nube de Eight Sleep no es oficial y puede cambiar sin aviso. Gladys guarda la contraseña y nunca se escribe en los registros.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra un issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-eight-sleep/issues).
