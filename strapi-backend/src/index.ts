import { createFirstPublishNotificationMiddleware } from "./services/first-publish-middleware";
import { sendFirstPublishNotifications } from "./services/first-publish-notifications";
import { createCloudflarePagesRebuildMiddleware } from "./services/cloudflare-pages-rebuild";

export default {
  register({ strapi }) {
    strapi.documents.use(
      createFirstPublishNotificationMiddleware(
        strapi,
        sendFirstPublishNotifications,
      ),
    );
    strapi.documents.use(createCloudflarePagesRebuildMiddleware(strapi));
  },
  bootstrap() {},
};
