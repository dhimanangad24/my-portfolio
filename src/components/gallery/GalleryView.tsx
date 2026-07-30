"use client";

import { Column, Row, Tag, Text } from "@once-ui-system/core";
import { projects } from "@/resources";
import { SmartLink } from "@once-ui-system/core";

export default function GalleryView() {
  return (
    <Column fillWidth gap="16" marginBottom="40">
      {projects.map((project, index) => {
        const card = (
          <Column
            fillWidth
            gap="12"
            padding="24"
            radius="l"
            border="neutral-alpha-weak"
            background="surface"
          >
            <Row fillWidth horizontal="between" vertical="center" gap="16" wrap>
              <Text variant="heading-strong-l">{project.title}</Text>
              <Text variant="label-default-s" onBackground="neutral-weak">
                {project.timeframe}
              </Text>
            </Row>
            <Text variant="body-default-m" onBackground="neutral-weak">
              {project.description}
            </Text>
            <Row gap="8" wrap vertical="center">
              <Tag size="s">{project.tag}</Tag>
              {project.link && (
                <Text variant="label-default-s" onBackground="brand-weak">
                  Read case study →
                </Text>
              )}
            </Row>
          </Column>
        );

        return project.link ? (
          <SmartLink key={index} href={project.link} style={{ width: "100%" }}>
            {card}
          </SmartLink>
        ) : (
          <Column key={index} fillWidth>
            {card}
          </Column>
        );
      })}
    </Column>
  );
}
