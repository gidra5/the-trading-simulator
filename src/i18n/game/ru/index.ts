import expertise from "./expertise";
import { plannerRu } from "../planner";
import { openingRu } from "../opening";
import skills from "./skills";
import campaign from "./campaign";
import chronicle from "./chronicle";
import city from "./city";
import common from "./common";
import contracts from "./contracts";
import exchange from "./exchange";
import fabrication from "./fabrication";
import feedback from "./feedback";
import finance from "./finance";
import government from "./government";
import household from "./household";
import industry from "./industry";
import knowledge from "./knowledge";
import land from "./land";
import metropolis from "./metropolis";
import neighbors from "./neighbors";
import operations from "./operations";
import partners from "./partners";
import residents from "./residents";
import saves from "./saves";
import sharedMap from "./sharedMap";
import story from "./story";
import tradeDesk from "./tradeDesk";
import work from "./work";

export default {
  ...campaign,
  ...chronicle,
  ...expertise,
  ...skills,
  ...plannerRu,
  ...openingRu,
  ...city,
  ...common,
  ...contracts,
  ...exchange,
  ...fabrication,
  ...feedback,
  ...finance,
  ...government,
  ...household,
  ...industry,
  ...knowledge,
  ...land,
  ...metropolis,
  ...neighbors,
  ...operations,
  ...partners,
  ...residents,
  ...saves,
  ...sharedMap,
  ...story,
  ...tradeDesk,
  ...work,
};
