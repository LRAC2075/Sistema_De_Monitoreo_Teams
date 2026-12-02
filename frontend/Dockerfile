# frontend/Dockerfile
# Usa una imagen de Node.js ligera
FROM node:22-slim

# Instala pnpm globalmente
RUN npm install -g pnpm

# Establece el directorio de trabajo
WORKDIR /app

# Copia los archivos de dependencias
COPY package.json pnpm-lock.yaml* ./

# Instala las dependencias
RUN pnpm install

# Copia el resto del código del frontend
COPY . .

# Expone el puerto del servidor de desarrollo de Vite
EXPOSE 5173

# Comando para iniciar el servidor de desarrollo.
# El flag "--host 0.0.0.0" es CRUCIAL para que puedas acceder desde tu navegador fuera del contenedor.
CMD ["pnpm", "run", "dev", "--host", "0.0.0.0"]
