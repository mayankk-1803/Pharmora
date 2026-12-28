import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type, plainToInstance } from "class-transformer";
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
  isEmail,
  validateSync,
} from "class-validator";
import { BadRequestException } from "@nestjs/common";
export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
class Hours {
  @ApiProperty() @IsIn(days) day!: string;
  @ApiProperty() @IsIn(["OPEN", "CLOSED", "ALL_DAY"]) mode!:
    "OPEN" | "CLOSED" | "ALL_DAY";
  @ApiProperty() @IsString() @MaxLength(5) opens!: string;
  @ApiProperty() @IsString() @MaxLength(5) closes!: string;
}
export class Data {
  @ApiPropertyOptional({ maxLength: 100 })
  @ValidateIf((o) => o.name !== undefined)
  @IsString()
  @MaxLength(100)
  name?: string;
  @ApiPropertyOptional({ maxLength: 500 })
  @ValidateIf((o) => o.description !== undefined)
  @IsString()
  @MaxLength(500)
  description?: string;
  @ApiPropertyOptional({ maxLength: 160 })
  @ValidateIf((o) => o.addressLine1 !== undefined)
  @IsString()
  @MaxLength(160)
  addressLine1?: string;
  @ApiPropertyOptional({ maxLength: 160 })
  @ValidateIf((o) => o.addressLine2 !== undefined)
  @IsString()
  @MaxLength(160)
  addressLine2?: string;
  @ApiPropertyOptional({ maxLength: 80 })
  @ValidateIf((o) => o.city !== undefined)
  @IsString()
  @MaxLength(80)
  city?: string;
  @ApiPropertyOptional({ maxLength: 80 })
  @ValidateIf((o) => o.district !== undefined)
  @IsString()
  @MaxLength(80)
  district?: string;
  @ApiPropertyOptional({ maxLength: 80 })
  @ValidateIf((o) => o.locality !== undefined)
  @IsString()
  @MaxLength(80)
  locality?: string;
  @ApiPropertyOptional({ maxLength: 80 })
  @ValidateIf((o) => o.state !== undefined)
  @IsString()
  @MaxLength(80)
  state?: string;
  @ApiPropertyOptional({ maxLength: 50 })
  @ValidateIf((o) => o.country !== undefined)
  @IsString()
  @MaxLength(50)
  country?: string;
  @ApiPropertyOptional({ maxLength: 6 })
  @ValidateIf((o) => o.pinCode !== undefined)
  @IsString()
  @MaxLength(6)
  pinCode?: string;
  @ApiPropertyOptional({ maxLength: 254 })
  @ValidateIf((o) => o.businessEmail !== undefined)
  @IsString()
  @MaxLength(254)
  businessEmail?: string;
  @ApiPropertyOptional({ maxLength: 16 })
  @ValidateIf((o) => o.businessPhone !== undefined)
  @IsString()
  @MaxLength(16)
  businessPhone?: string;
  @ApiPropertyOptional({ maxLength: 16 })
  @ValidateIf((o) => o.alternatePhone !== undefined)
  @IsString()
  @MaxLength(16)
  alternatePhone?: string;
  @ApiPropertyOptional({ maxLength: 80 })
  @ValidateIf((o) => o.slug !== undefined)
  @IsString()
  @MaxLength(80)
  slug?: string;
  @ApiPropertyOptional()
  @ValidateIf((o) => o.pharmacyType !== undefined)
  @IsIn(["RETAIL", "HOSPITAL"])
  pharmacyType?: "RETAIL" | "HOSPITAL";
  @ApiPropertyOptional({ type: [Hours] })
  @ValidateIf((o) => o.openingHours !== undefined)
  @IsArray()
  @ArrayMaxSize(7)
  @ValidateNested({ each: true })
  @Type(() => Hours)
  openingHours?: Hours[];
}
class Version {
  @ApiProperty() @IsInt() @Min(0) @Max(2147483647) version!: number;
}
export class Draft extends Version {
  @ApiProperty() @IsInt() @Min(1) @Max(6) currentStep!: number;
  @ApiProperty()
  @IsObject()
  @ValidateNested()
  @Type(() => Data)
  formData!: Data;
}
export class Finish extends Version {
  @ApiProperty() @Equals(true) confirmed!: boolean;
}
export class Status {
  @ApiProperty() onboardingStatus!: string;
}
export class Proposal {
  @ApiProperty() slug!: string;
  @ApiProperty() available!: boolean;
}
export class Result {
  @ApiProperty() adminCode!: string;
  @ApiProperty() destination!: string;
}
export class IdentityInput {
  @ApiProperty() @IsString() @MaxLength(100) name!: string;
  @ApiProperty() @IsString() @MaxLength(80) city!: string;
  @ApiProperty() @IsString() @MaxLength(80) locality!: string;
  @ApiProperty() @IsString() @MaxLength(80) slug!: string;
}
const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const phone = /^(?:\+91)?[1-9]\d{9}$/;
export function validateFinal(raw: object) {
  const d = plainToInstance(Data, raw);
  if (validateSync(d, { whitelist: true, forbidNonWhitelisted: true }).length)
    throw new BadRequestException();
  for (const [key, value] of Object.entries(d))
    if (typeof value === "string") Object.assign(d, { [key]: value.trim() });
  const {
    name,
    pharmacyType,
    description,
    addressLine1,
    addressLine2,
    locality,
    city,
    district,
    state,
    country,
    pinCode,
    businessEmail,
    businessPhone,
    alternatePhone,
    openingHours,
    slug,
  } = d;
  if (
    !name ||
    name.length < 2 ||
    !/\p{L}/u.test(name) ||
    !pharmacyType ||
    !addressLine1 ||
    !city ||
    !locality ||
    !district ||
    !state ||
    country !== "India" ||
    !/^[1-9]\d{5}$/.test(pinCode || "") ||
    !businessEmail ||
    !isEmail(businessEmail) ||
    !phone.test(businessPhone || "") ||
    (alternatePhone && !phone.test(alternatePhone)) ||
    openingHours?.length !== 7 ||
    !openingHours.every(
      (h, i) =>
        h.day === days[i] &&
        (h.mode !== "OPEN" ||
          (time.test(h.opens) && time.test(h.closes) && h.opens !== h.closes)),
    )
  )
    throw new BadRequestException();
  return {
    name,
    pharmacyType,
    description,
    address: {
      addressLine1,
      addressLine2,
      locality,
      city,
      district,
      state,
      country,
      pinCode,
    },
    businessEmail,
    businessPhone,
    alternatePhone,
    openingHours: openingHours.map((h) =>
      h.mode === "OPEN" ? h : { day: h.day, mode: h.mode },
    ),
    slug: slug || "",
  };
}
