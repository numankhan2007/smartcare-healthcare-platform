package com.smartcare.user.service;

import com.smartcare.user.dto.UserRegistrationRequest;
import com.smartcare.user.dto.UserRequest;
import com.smartcare.user.dto.UserResponse;
import com.smartcare.user.entity.Role;
import com.smartcare.user.entity.User;
import com.smartcare.user.exception.DuplicateEmailException;
import com.smartcare.user.exception.UserNotFoundException;
import com.smartcare.user.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

/**
 * Service layer containing business logic for managing SmartCare users.
 */
@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public UserResponse createUser(UserRegistrationRequest request) {
        String normalizedEmail = normalizeEmail(request.email());

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateEmailException(normalizedEmail);
        }

        String passwordHash = passwordEncoder.encode(request.password());
        User user = request.toEntity(normalizedEmail, passwordHash);
        User savedUser = userRepository.save(user);
        return UserResponse.fromEntity(savedUser);
    }

    @Transactional(readOnly = true)
    public Page<UserResponse> getUsers(Pageable pageable) {
        return userRepository.findAll(pageable).map(UserResponse::fromEntity);
    }

    @Transactional(readOnly = true)
    public UserResponse getUserById(Long id) {
        User user = findUserOrThrow(id);
        return UserResponse.fromEntity(user);
    }

    @Transactional
    public UserResponse updateUser(Long id, UserRequest request) {
        User existingUser = findUserOrThrow(id);
        String normalizedEmail = normalizeEmail(request.email());

        // Allow keeping the same email, but reject an email already owned by another user.
        if (!normalizedEmail.equals(existingUser.getEmail())
                && userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateEmailException(normalizedEmail);
        }

        existingUser.setFullName(request.fullName().trim());
        existingUser.setEmail(normalizedEmail);
        existingUser.setPhoneNumber(
                (request.phoneNumber() != null && !request.phoneNumber().isBlank())
                        ? request.phoneNumber().trim()
                        : null
        );

        User updatedUser = userRepository.save(existingUser);
        return UserResponse.fromEntity(updatedUser);
    }

    @Transactional
    public UserResponse updateUserRole(Long id, Role role) {
        User existingUser = findUserOrThrow(id);
        existingUser.setRole(role);
        User updatedUser = userRepository.save(existingUser);
        return UserResponse.fromEntity(updatedUser);
    }

    @Transactional
    public void deleteUser(Long id) {
        User existingUser = findUserOrThrow(id);
        userRepository.delete(existingUser);
    }

    private User findUserOrThrow(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new UserNotFoundException(id));
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
