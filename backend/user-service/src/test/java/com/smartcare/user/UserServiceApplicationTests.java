package com.smartcare.user;

import com.smartcare.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:smartcare_user_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS user_service",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "jwt.secret=test-only-jwt-secret-key-with-at-least-32-bytes!"
})
@ActiveProfiles("test")
class UserServiceApplicationTests {

    @Autowired
    private UserRepository userRepository;

    @Test
    void contextLoadsWithAnIsolatedEmptyTestDatabase() {
        assertTrue(userRepository.findAll().isEmpty());
    }
}
