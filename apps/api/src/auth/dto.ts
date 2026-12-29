import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from "class-validator";
import { Transform } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
const trim = () =>
  Transform(({ value }) => (typeof value === "string" ? value.trim() : value));
export class Email {
  @ApiProperty()
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;
}
export class Login extends Email {
  @ApiProperty({ format: "password" })
  @IsString()
  @Length(1, 128)
  password!: string;
}
export class Register extends Login {
  @ApiProperty() @trim() @IsString() @Length(2, 100) fullName!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\+?[0-9]{7,15}$/)
  phoneNumber?: string;
  @ApiProperty({ format: "password" })
  @IsString()
  @MaxLength(128)
  confirmPassword!: string;
}
export class Token {
  @ApiProperty() @Matches(/^[\w-]{43}$/) token!: string;
}
export class NewPassword {
  @ApiProperty({ format: "password" })
  @IsString()
  @Length(12, 128)
  password!: string;
  @ApiProperty({ format: "password" })
  @IsString()
  @MaxLength(128)
  confirmPassword!: string;
}
export class Reset extends NewPassword {
  @ApiProperty() @Matches(/^[\w-]{43}$/) token!: string;
}
export class Change extends NewPassword {
  @ApiProperty({ format: "password" })
  @IsString()
  @Length(1, 128)
  currentPassword!: string;
}
export interface ProfileDto {
  platformDestination?: string;
  pharmacies: { name: string; adminCode: string }[];
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  platformRole: "SUPER_ADMIN" | "USER";
  onboardingStatus: "PENDING" | "COMPLETED";
  emailVerifiedAt?: Date | null;
}
