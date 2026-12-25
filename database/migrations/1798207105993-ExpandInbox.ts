import { MigrationInterface, QueryRunner } from "typeorm";

export class ExpandInbox1798207105993 implements MigrationInterface {
    name = 'ExpandInbox1798207105993'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX \`IDX_inbox_notification_recipient_read_created\` ON \`inbox_notifications\``);
        await queryRunner.query(`ALTER TABLE \`inbox_notifications\` CHANGE \`source\` \`source\` enum ('ORFANATO_STUDIO', 'CLUBINHO_LESSONS', 'PUBLIC_INTERACTION', 'FEED_MODERATION', 'CONTENT_MODERATION', 'COMMUNICATION', 'SHELTER_OPERATION', 'EVENTS', 'REMINDERS') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`inbox_notifications\` CHANGE \`type\` \`type\` enum ('PRODUCTION_COMPLETED', 'SUBMITTED_FOR_REVIEW', 'RESUBMITTED_FOR_REVIEW', 'CHANGES_REQUESTED', 'STAGE_APPROVED', 'PUBLISHED', 'GENERATION_COMPLETED', 'GENERATION_FAILED', 'CONTACT_RECEIVED', 'USER_REGISTRATION_PENDING', 'ACCOUNT_APPROVED', 'FEED_PHOTO_PENDING', 'FEED_PHOTO_APPROVED', 'FEED_PHOTO_REJECTED', 'FEED_COMMENT_PENDING', 'FEED_COMMENT_APPROVED', 'FEED_COMMENT_REJECTED', 'IDEA_PENDING', 'IDEA_APPROVED', 'COMMENT_RECEIVED', 'FEEDBACK_RECEIVED', 'VISIT_REPORT_SUBMITTED', 'ACCEPTED_CHRIST_REGISTERED', 'INTEGRATION_CREATED', 'CRIMINAL_RECORD_SUBMITTED', 'TEAM_ASSIGNMENT_CHANGED', 'EVENT_CREATED', 'EVENT_UPDATED', 'EVENT_DELETED', 'PAGELA_REMINDER', 'VISIT_REPORT_REMINDER') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`inbox_notifications\` CHANGE \`targetKind\` \`targetKind\` enum ('STUDIO_PACKAGE', 'CLUBINHO_LESSON', 'ADMIN_CONTACTS', 'ADMIN_USERS', 'ADMIN_SHELTER_PHOTOS', 'ADMIN_FEED_COMMENTS', 'ADMIN_IDEAS_SECTIONS', 'ADMIN_COMMENTS', 'ADMIN_FEEDBACKS', 'ADMIN_VISIT_REPORTS', 'ADMIN_SHELTERED', 'ADMIN_CRIMINAL_RECORDS', 'INTEGRATIONS_MANAGER', 'FEED_POST', 'MEMBER_PHOTOS', 'IDEAS_PAGE', 'MEMBER_AREA', 'EVENTS_PAGE', 'SHELTERED_AREA', 'VISIT_REPORT_PENDINGS') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`inbox_notifications\` CHANGE \`readAt\` \`readAt\` datetime(6) NULL`);
        await queryRunner.query(`CREATE INDEX \`IDX_inbox_notification_recipient_read_created\` ON \`inbox_notifications\` (\`recipientId\`, \`readAt\`, \`createdAt\`)`);
        await queryRunner.query(`CREATE INDEX \`IDX_inbox_notification_recipient_updated\` ON \`inbox_notifications\` (\`recipientId\`, \`updatedAt\`)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX \`IDX_inbox_notification_recipient_updated\` ON \`inbox_notifications\``);
        await queryRunner.query(`DROP INDEX \`IDX_inbox_notification_recipient_read_created\` ON \`inbox_notifications\``);
        await queryRunner.query(`ALTER TABLE \`inbox_notifications\` CHANGE \`readAt\` \`readAt\` datetime(0) NULL`);
        await queryRunner.query(`ALTER TABLE \`inbox_notifications\` CHANGE \`targetKind\` \`targetKind\` enum ('STUDIO_PACKAGE', 'CLUBINHO_LESSON') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`inbox_notifications\` CHANGE \`type\` \`type\` enum ('PRODUCTION_COMPLETED', 'SUBMITTED_FOR_REVIEW', 'RESUBMITTED_FOR_REVIEW', 'CHANGES_REQUESTED', 'STAGE_APPROVED', 'PUBLISHED', 'GENERATION_COMPLETED', 'GENERATION_FAILED') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`inbox_notifications\` CHANGE \`source\` \`source\` enum ('ORFANATO_STUDIO', 'CLUBINHO_LESSONS') NOT NULL`);
        await queryRunner.query(`CREATE INDEX \`IDX_inbox_notification_recipient_read_created\` ON \`inbox_notifications\` (\`recipientId\`, \`readAt\`, \`createdAt\`)`);
    }

}
