import { InboxNotificationSource } from "../enums/inbox-notification-source.enum";
import { InboxNotificationType } from "../enums/inbox-notification-type.enum";

export const INBOX_SOURCE_LABELS: Readonly<
  Record<InboxNotificationSource, string>
> = {
  [InboxNotificationSource.PUBLIC_INTERACTION]: "Interações públicas",
  [InboxNotificationSource.FEED_MODERATION]: "Feed",
  [InboxNotificationSource.CONTENT_MODERATION]: "Moderação de conteúdo",
  [InboxNotificationSource.COMMUNICATION]: "Comunicação",
  [InboxNotificationSource.SHELTER_OPERATION]: "Operações dos abrigos",
  [InboxNotificationSource.EVENTS]: "Agenda",
  [InboxNotificationSource.REMINDERS]: "Lembretes",
  [InboxNotificationSource.ORFANATO_STUDIO]: "Estúdio Orfanato",
  [InboxNotificationSource.CLUBINHO_LESSONS]: "Estúdio Clubinho",
};

export const INBOX_TYPE_TITLES: Readonly<
  Record<InboxNotificationType, string>
> = {
  [InboxNotificationType.CONTACT_RECEIVED]: "Novo contato pelo site",
  [InboxNotificationType.USER_REGISTRATION_PENDING]:
    "Cadastro aguardando aprovação",
  [InboxNotificationType.ACCOUNT_APPROVED]: "Conta aprovada",
  [InboxNotificationType.FEED_PHOTO_PENDING]: "Publicação aguardando aprovação",
  [InboxNotificationType.FEED_PHOTO_APPROVED]: "Publicação aprovada",
  [InboxNotificationType.FEED_PHOTO_REJECTED]: "Publicação recusada",
  [InboxNotificationType.FEED_COMMENT_PENDING]:
    "Comentário do feed aguardando aprovação",
  [InboxNotificationType.FEED_COMMENT_APPROVED]: "Comentário aprovado",
  [InboxNotificationType.FEED_COMMENT_REJECTED]: "Comentário recusado",
  [InboxNotificationType.IDEA_PENDING]: "Ideia aguardando aprovação",
  [InboxNotificationType.IDEA_APPROVED]: "Ideia publicada",
  [InboxNotificationType.COMMENT_RECEIVED]: "Novo comentário no site",
  [InboxNotificationType.FEEDBACK_RECEIVED]: "Nova avaliação do site",
  [InboxNotificationType.VISIT_REPORT_SUBMITTED]: "Relatório de visita enviado",
  [InboxNotificationType.ACCEPTED_CHRIST_REGISTERED]: "Nova decisão por Cristo",
  [InboxNotificationType.INTEGRATION_CREATED]: "Novo cadastro na Integração FM",
  [InboxNotificationType.CRIMINAL_RECORD_SUBMITTED]: "Antecedentes enviados",
  [InboxNotificationType.TEAM_ASSIGNMENT_CHANGED]: "Sua equipe mudou",
  [InboxNotificationType.EVENT_CREATED]: "Novo evento",
  [InboxNotificationType.EVENT_UPDATED]: "Evento atualizado",
  [InboxNotificationType.EVENT_DELETED]: "Evento cancelado",
  [InboxNotificationType.PAGELA_REMINDER]: "Pagela pendente",
  [InboxNotificationType.VISIT_REPORT_REMINDER]: "Relatório de visita pendente",
  [InboxNotificationType.PRODUCTION_COMPLETED]: "Produção concluída",
  [InboxNotificationType.SUBMITTED_FOR_REVIEW]: "Enviado para revisão",
  [InboxNotificationType.RESUBMITTED_FOR_REVIEW]: "Reenviado para revisão",
  [InboxNotificationType.CHANGES_REQUESTED]: "Ajuste solicitado",
  [InboxNotificationType.STAGE_APPROVED]: "Item aprovado",
  [InboxNotificationType.PUBLISHED]: "Publicado",
  [InboxNotificationType.GENERATION_COMPLETED]: "Geração concluída",
  [InboxNotificationType.GENERATION_FAILED]: "Falha na geração",
};
