FROM eclipse-temurin:21-jdk
WORKDIR /app
COPY . .
EXPOSE 3000
CMD ["java", "Server.java"]
