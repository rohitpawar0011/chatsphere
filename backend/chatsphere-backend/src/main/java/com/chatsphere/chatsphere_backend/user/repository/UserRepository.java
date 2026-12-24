
package com.chatsphere.chatsphere_backend.user.repository;

import com.chatsphere.chatsphere_backend.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByUsername(String username);

    boolean existsByEmail(String email);

    boolean existsByUsername(String username);

    @Query("""
            SELECT u FROM User u
            WHERE u.id <> :currentUserId
              AND u.enabled = true
              AND (
                  LOWER(u.username) LIKE LOWER(CONCAT('%', :query, '%'))
                  OR LOWER(u.displayName) LIKE LOWER(CONCAT('%', :query, '%'))
              )
            ORDER BY u.displayName ASC, u.username ASC
            """)
    Page<User> searchUsers(
            @Param("query") String query,
            @Param("currentUserId") Long currentUserId,
            Pageable pageable
    );
}
