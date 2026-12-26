package com.chatsphere.chatsphere_backend.contact.repository;

import com.chatsphere.chatsphere_backend.contact.entity.Contact;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ContactRepository extends JpaRepository<Contact, Long> {

    List<Contact> findAllByOwnerId(Long ownerId);

    boolean existsByOwnerIdAndContactUserId(Long ownerId, Long contactUserId);

    void deleteByOwnerIdAndContactUserId(Long ownerId, Long contactUserId);
}
