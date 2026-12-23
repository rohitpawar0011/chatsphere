package com.chatsphere.chatsphere_backend.message.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor
public class MessageSocketEvent {

    private MessageEventType type;

    private MessageResponse message;

    private MessageReceiptResponse receipt;

    public static MessageSocketEvent ofMessage(
            MessageEventType type,
            MessageResponse message
    ) {
        return MessageSocketEvent.builder()
                .type(type)
                .message(message)
                .build();
    }

    public static MessageSocketEvent ofReceipt(
            MessageEventType type,
            MessageReceiptResponse receipt
    ) {
        return MessageSocketEvent.builder()
                .type(type)
                .receipt(receipt)
                .build();
    }
}
