FROM eclipse-temurin:21-jdk-alpine
WORKDIR /app
RUN addgroup -S hiwar && adduser -S hiwar -G hiwar
COPY index.html style.css features.css script.js features.js account.js Server.java ./
USER hiwar
EXPOSE 3000
CMD ["java", "Server.java"]
