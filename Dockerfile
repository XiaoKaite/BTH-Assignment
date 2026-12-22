FROM public.ecr.aws/docker/library/node:23

WORKDIR /app

# This image copies the submitted checkout, rather than cloning a repository at
# build time. That keeps the build self-contained and independent of GitHub
# credentials or a particular repository URL.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY src ./src

ENTRYPOINT ["node", "src/index.js"]
