FROM eclipse-temurin:21-jdk-alpine
WORKDIR /app
RUN addgroup -S hiwar && adduser -S hiwar -G hiwar
COPY index.html Server.java ./
COPY assets ./assets
USER hiwar
EXPOSE 3000
CMD ["java", "Server.java"]
