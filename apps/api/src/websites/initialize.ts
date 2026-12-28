import { Injectable } from "@nestjs/common";
import { Store } from "../auth/store";
@Injectable()
export class InitializeWebsite {
  constructor(private db: Store) {}
  async create(userId: string, tenantId: string, pharmacyId: string) {
    const scope = { tenantId, pharmacyId };
    const theme = await this.db.themes.create(scope);
    await this.db.log("DEFAULT_THEME_INITIALIZED", userId, tenantId);
    await this.db.websites.create({ ...scope, themeId: theme._id });
    await this.db.log("WEBSITE_DRAFT_CREATED", userId, tenantId);
  }
}
