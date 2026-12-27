package com.chatsphere.chatsphere_backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;
import java.nio.file.Paths;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final String avatarsDir;

    public WebConfig(
            @Value("${app.upload.avatars-dir:uploads/avatars}") String avatarsDir
    ) {
        this.avatarsDir = avatarsDir;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        Path resolved = Paths.get(avatarsDir).toAbsolutePath().normalize();
        String location = resolved.toUri().toString();
        if (!location.endsWith("/")) {
            location = location + "/";
        }

        registry.addResourceHandler("/uploads/avatars/**")
                .addResourceLocations(location);
    }
}
