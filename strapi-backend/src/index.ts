import { createFirstPublishNotificationMiddleware } from "./services/first-publish-middleware";
import { sendFirstPublishNotifications } from "./services/first-publish-notifications";

export default {
  register({ strapi }) {
    strapi.documents.use(
      createFirstPublishNotificationMiddleware(
        strapi,
        sendFirstPublishNotifications,
      ),
    );
  },
  bootstrap() {},
};
